import { db } from "./supabase.mjs";
import { notify } from "./studio.mjs";

const owner = "info@stilledev.se";
const uuid = value => typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
export const validEmail = value => typeof value === "string" && value.length <= 254 &&
    /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value) && !value.includes("..");
const clean = v => typeof v === "string" ? v.trim() : "";
const failure = (status, error) => ({ status, data:{ error } });
const success = data => ({ status:200, data });

async function mail(key, data) {
    const token = process.env.RESEND_API_KEY?.trim(), from = process.env.CONTACT_FROM_EMAIL?.trim();
    if (!token || !from) throw Error("mail configuration");
    const result = await fetch("https://api.resend.com/emails", {
        method:"POST", signal:AbortSignal.timeout(8000),
        headers:{Authorization:"Bearer "+token, "Content-Type":"application/json","Idempotency-Key":key},
        body: JSON.stringify({from, ...data})
    });
    if (!result.ok) throw Error("mail refused");
}

async function notifyOwner(lead) {
    if (lead.source === "studio") return notify(lead.thread_id,lead.service);
    await mail(lead.request_id, {
        to:[owner], reply_to:lead.email,
        subject:"Stilledev · "+lead.service,
        text:[lead.name,lead.email,lead.timing,"",lead.body,"","Review and reply at https://www.stilledev.se/admin#messages"].join("\n")
    });
    if (lead.id) await db.patch("stille_leads","?id=eq."+lead.id,{notified_at:new Date().toISOString()});
}

export async function receiveContact(input, configured) {
    const {name,email,message,requestId} = input;
    const service = clean(input.service) || "General inquiry";
    const timing = clean(input.timing) || "Flexible";
    if (!uuid(requestId) || !validEmail(email) || /[\x00-\x1f\x7f]/.test(name) ||
        message.length < 6 || message.includes("\0") || clean(input.company_url) ||
        (message.match(/https?:\/\//gi)||[]).length > 5 ||
        !["General inquiry","Website","Software","AI workflow","IT support","Other"].includes(service) ||
        !["Flexible","Within a month","1–3 months","Later"].includes(timing))
        return failure(400,"Check your details and add a short description of your project.");
    const lead = {name,email:email.toLowerCase(),body:message,service,timing,request_id:requestId};
    if (!configured && !process.env.RESEND_API_KEY) return failure(503,"Please email Oliver directly.");
    if (configured) {
        const saved = await db.insert("rpc/stille_contact",{
            p_request:requestId,p_name:name,p_email:lead.email,p_body:message,p_service:service,p_timing:timing
        });
        if (saved?.error === "limit") return failure(429,"Please wait ten minutes before sending another inquiry.");
        if (saved?.error === "conflict") return failure(409,"This reference is already used. Please review your message.");
        if (!uuid(saved?.id)) throw Error("not saved");
        lead.id=saved.id;
        if (saved.notified) return success({ reply:"Already received. Oliver has your message." });
    }
    try { await notifyOwner(lead); }
    catch {
        if (!lead.id) return failure(502,"Email unavailable.");
        console.warn("[contact] owner notification pending");
    }
    return success({reply:lead.id ? "Saved in Oliver’s inbox. Reference "+lead.id.slice(0,8).toUpperCase()+". Keep an eye on your email." : "Your message has been sent to Oliver."});
}

// Called exclusively after the signed owner session and same-origin checks.
export async function manageContact(input) {
    const {id, action} = input;
    if (action === "crm-list") {
        const offset = Number.isSafeInteger(input.offset) && input.offset>0 ? input.offset : 0;
        const filter = ["new","review","replied","quoted","won","closed"].includes(input.stage) ? "&stage=eq."+input.stage : "";
        const rows=await db.select("stille_leads","?select=id,name,service,stage,notified_at,created_at&order=created_at.desc,id.desc&limit=21&offset="+offset+filter);
        return success({rows:rows.slice(0,20),more:rows.length>20});
    }
    if (action==="crm-projects") {
        const offset=Number.isSafeInteger(input.offset)&&input.offset>0?input.offset:0;
        const rows=await db.select("stille_projects","?select=*,stille_customers(name,email)&order=created_at.desc,id.desc&limit=21&offset="+offset);
        return success({rows:rows.slice(0,20),more:rows.length>20});
    }
    if (!uuid(id)) return failure(400,"Invalid reference.");
    const where="?id=eq."+id;
    if(action==="crm-project") {
        if(!["discovery","development","review","delivered"].includes(input.phase)||clean(input.next).length>500)
            return failure(400,"Check the phase and next step.");
        const rows=await db.patch("stille_projects",where,{phase:input.phase,next_step:clean(input.next)});
        return rows.length?success({ok:true}):failure(404,"Project unavailable.");
    }
    const [lead]=await db.select("stille_leads",where+"&select=*,stille_outbox(*),stille_projects(*)");
    if (!lead) return failure(404,"Inquiry unavailable.");
    if(action==="crm-read") return success({lead});
    if(action==="crm-notify" && !lead.notified_at) {
        try { await notifyOwner(lead); return success({ok:true}); }
        catch {return failure(503,"Notification unavailable. The inquiry is saved.");}
    }
    if(action==="crm-stage" && ["review","closed"].includes(input.stage)) {
        const updated=await db.patch("stille_leads",where+"&stage=neq.won",{stage:input.stage});
        return updated.length?success({ok:true}):failure(409,"Converted projects are managed under Customers.");
    }
    if(action==="crm-convert" && lead.stage!=="closed" && clean(input.title) && input.title.length<=120) {
        const project=await db.insert("rpc/stille_convert",{p_lead:id,p_title:input.title});
        return success({project});
    }
    if(action!=="crm-send" || lead.stage==="closed" || !validEmail(lead.email)) return failure(400,"Action unavailable.");
    const {kind,key,amount}=input, body=clean(input.body);
    if(!uuid(key)||!["reply","quote"].includes(kind)||!body||body.length>5000 ||
        (kind==="quote" && (!Number.isSafeInteger(amount)||amount<1||amount>99999999)))
        return failure(400,"Check the text and quote total.");
    const note={id:key,lead_id:id,kind,amount_sek:kind==="quote"?amount:null,body};
    let [prior]=lead.stille_outbox.filter(m=>m.id===key);
    if(prior) {
        if(prior.body!==body||prior.kind!==kind||prior.amount_sek!==note.amount_sek)
            return failure(409,"Message changed. Reopen the inquiry.");
        if(prior.sent_at) return success({ok:true});
        if(Date.now()-Date.parse(prior.created_at)>23*3600000)
            return failure(409,"Check the provider before composing a new email. The retry window expired.");
    } else await db.insert("stille_outbox",note);
    try {
        await mail("crm-"+key,{to:[lead.email],reply_to:owner,
            subject:kind==="quote"?"Stilledev · Project quote":"Stilledev · Your inquiry",
            text:(kind==="quote"?"Quoted total · "+amount+" SEK\n\n":"")+body+"\n\nStilledev · "+owner});
        await db.insert("rpc/stille_mail_accepted",{p_id:key});
    } catch {return failure(503,"Delivery unconfirmed. Retry this same message to avoid duplicates.");}
    return success({ok:true});
}
