import { createHash, createHmac, randomBytes } from "node:crypto";
import { db,isConfigured } from "./supabase.mjs";
import { header,cookie,origin } from "./request.mjs";
import { COOKIE,effectiveRelease,rowsToOverride } from "./release.mjs";
import { verifySession } from "./session.mjs";
import { consult } from "./budai.mjs";
import readBody from "./body.mjs";
import adapt from "./respond.mjs";

const briefKey="__Host-stille-brief";
const hash=(token,fix)=>createHash("sha256").update(fix?"quick-fixes:"+token:token).digest("hex");
const json=(status,data,token,key=briefKey)=>Response.json(data,{status,headers:{
    "Cache-Control":"no-store, private","Vary":"Cookie",
    ...(token!==undefined?{"Set-Cookie":key+"="+token+"; Path=/; Max-Age="+(token?86400:0)+"; HttpOnly; Secure; SameSite=Strict"}:{})
}});
const fail=status=>json(status,{error:status===429?"Please wait before continuing.":status===409?"This session changed. Reopen the brief.":"Could not process this request."});
export async function open(req) {
    return !!(await workspaceAccess(req));
}
export async function workspaceAccess(req) {
    const config=rowsToOverride(await db.select("site_config","?select=key,value&limit=20"));
    if(config?.release_at && !Number.isFinite(Date.parse(config.release_at))) return false;
    if(!effectiveRelease(config).preLaunch) return "public";
    const token=cookie(req,COOKIE.session);
    const session=verifySession(token);
    if(!session || cookie(req,COOKIE.preview)==="1") return false;
    if(session.role==="owner") return cookie(req,COOKIE.devmode)==="1" && "preview";
    const [grant]=await db.select("dev_access","?select=expires_at&active=eq.true&token=eq."+encodeURIComponent(token)+"&limit=1");
    return grant && (!grant.expires_at || Date.parse(grant.expires_at)>Date.now()) && "preview";
}
export function slot(req,action,limit,seconds) {
    const ip=header(req,"x-vercel-forwarded-for") || req.socket?.remoteAddress || "unknown";
    const bucket=createHmac("sha256",process.env.STILLEDEV_SESSION_SECRET).update("studio/"+action+"/"+ip).digest("hex");
    return db.insert("rpc/stille_slot",{p_bucket:bucket,p_limit:limit,p_seconds:seconds});
}
export async function notify(id,service) {
    const fix=service==="quick-fixes";
    const token=process.env.RESEND_API_KEY?.trim(),from=process.env.CONTACT_FROM_EMAIL?.trim();
    if(!token || !from) throw Error("configuration");
    const result=await fetch("https://api.resend.com/emails",{
        method:"POST",signal:AbortSignal.timeout(8000),
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json","Idempotency-Key":"brief-"+id},
        body:JSON.stringify({from,to:["info@stilledev.se"],subject:(({automate:"Automate",scan:"Scan",quick:"Quick Fixes"})[service] || (fix?"Quick Fixes":"Custom Development"))+" · New project request",
            text:"A non-binding "+(fix?"IT support":"custom development")+" request is ready for manual review. Open https://www.stilledev.se/admin#messages"})
    });
    if(!result.ok) throw Error("notification");
    await db.patch("stille_requests","?thread_id=eq."+id,{notified_at:new Date().toISOString()});
}
function view({transcript,specification,estimate,revision},token,key) {
    return json(200,{transcript,specification,estimate,revision},token,key);
}
async function handle(req) {
    if(req.method!=="POST") return fail(405);
    if(!header(req,"origin") || header(req,"origin")!==origin(req) ||
        !/^application\/json(?:;|$)/i.test(header(req,"content-type")||"")) return fail(403);
    if(+header(req,"content-length")>8192) return fail(413);
    let b;
    try {
        b=typeof req.json==="function" || !req.body ? await readBody(req) :
            typeof req.body==="string"?JSON.parse(req.body):req.body;
    } catch {return fail(400);}
    if(!b || !["resume","message","submit","discard"].includes(b.action) || Buffer.byteLength(JSON.stringify(b))>8192) return fail(400);
    if(b.service!==undefined && !["custom-websites","quick-fixes"].includes(b.service)) return fail(400);
    const fix=b.service==="quick-fixes";
    const key=fix?"__Host-stille-fix":briefKey;
    if(!isConfigured()) return fail(503);
    if(!await open(req)) return fail(403);
    if(await slot(req,"all",45,60)!==true) return fail(429);
    const token=cookie(req,key);
    const digest=/^[a-f0-9]{64}$/.test(token||"")?hash(token,fix):null;
    const filter="?token_hash=eq."+digest+"&expires_at=gt."+encodeURIComponent(new Date().toISOString());
    const [thread]=digest?await db.select("stille_threads",filter):[];
    if(b.action==="resume") return thread?view(thread):json(200,{revision:0,transcript:[]});
    if((thread?.revision??0)!==b.revision || (!thread && b.action!=="message")) return fail(409);
    const match=filter+"&revision=eq."+b.revision;
    if(b.action==="discard") {
        if(!(await db.remove("stille_threads",match)).length) return fail(409);
        return json(200,{revision:0,transcript:[]},"",key);
    }
    if(b.action==="submit") {
        if(!thread.estimate || b.confirm!==true || typeof b.name!=="string" || b.name.trim().length<2 ||
           b.name.length>100 || /[\x00-\x1f]/.test(b.name) || typeof b.email!=="string" ||
           b.email.length>254 || !/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]{2,}$/.test(b.email)) return fail(400);
        if(await slot(req,"submit",4,3600)!==true) return fail(429);
        const id=await db.insert("rpc/stille_submit",{p_hash:digest,p_revision:b.revision,p_name:b.name.trim(),p_email:b.email});
        if(!id) return fail(409);
        // Delivery never rolls back the customer's submission. Admin can retry.
        await notify(id,thread.estimate.service).catch(()=>console.warn("[studio] notification pending"));
        return json(200,{submitted:true},"",key);
    }
    if(typeof b.message!=="string" || !b.message.trim() || b.message.length>1600 || b.message.includes("\0") ||
       b.revision>=30 || b.notice!==true) return fail(400);
    if(await slot(req,"ai",8,60)!==true || await slot(req,"daily",60,86400)!==true) return fail(429);
    const prior=thread || {transcript:[]};
    const sent=new Date().toISOString();
    const {reply,specification,estimate}=await consult(prior,b.message,b.service);
    const update={revision:b.revision+1,specification,estimate,transcript:[
        ...prior.transcript,{role:"user",content:b.message,at:sent},
        {role:"assistant",content:reply,at:new Date().toISOString()}
    ]};
    if(!thread) {
        const fresh=randomBytes(32).toString("hex");
        const [created]=await db.insert("stille_threads",{...update,token_hash:hash(fresh,fix)});
        return view(created,fresh,key);
    }
    const [saved]=await db.patch("stille_threads",match,update);
    return saved?view(saved):fail(409);
}
export default adapt(async req=>{
    try {return await handle(req);} catch {return fail(503);}
});
