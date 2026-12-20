import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createSession } from "../lib/session.mjs";
import admin from "../api/admin/data.mjs";
import { receiveContact } from "../lib/contact.mjs";

Object.assign(process.env,{
    STILLEDEV_SESSION_SECRET:"x".repeat(40),
    SUPABASE_URL:"https://fixture.invalid",
    SUPABASE_SERVICE_ROLE_KEY:"fixture",
    RESEND_API_KEY:"fixture", CONTACT_FROM_EMAIL:"studio@example.invalid"
});
const id=randomUUID(), key=randomUUID();
const lead={id,source:"contact",stage:"new",request_id:randomUUID(),name:"Fixture",
    email:"qa@example.invalid",service:"Website",stille_outbox:[]};
const form={...lead,message:"A booking site",requestId:lead.request_id};
const calls=[];
let sent,notification=false;
globalThis.fetch=async (url,opt)=>{
    const path=new URL(url).pathname;
    const body=opt.body && JSON.parse(opt.body);
    calls.push(path);
    if(path==="/rest/v1/rpc/stille_contact") return Response.json({id,notified:false});
    if(path==="/rest/v1/stille_leads") return Response.json([lead]);
    if(path==="/rest/v1/stille_outbox") {
        lead.stille_outbox.push(body);
        return Response.json([body]);
    }
    if(path==="/emails") {
        if(body.to[0]==="info@stilledev.se") {
            notification=true;
            return Response.json({}, {status:503});
        }
        sent=body;
        return Response.json({id:"accepted"});
    }
    if(path==="/rest/v1/rpc/stille_mail_accepted") {
        lead.stille_outbox[0].sent_at=new Date().toISOString();
        return new Response(null,{status:204});
    }
    if(path==="/rest/v1/rpc/stille_convert") return Response.json(randomUUID());
    throw Error("Unexpected request");
};
for (const bad of [{company_url:"bot"},{timing:"unknown"},{email:"a@b.se\ncc:a@b.se"},{name:"A\rB"}])
    assert.equal((await receiveContact({...form,...bad},true)).status,400);
assert.equal(calls.length,0);
assert.equal((await receiveContact(form,true)).status,200);
assert.equal(calls[0],"/rest/v1/rpc/stille_contact");
assert.ok(notification);
const token=createSession();
async function post(data,origin="https://studio.invalid",auth=token){
    return admin(new Request("https://studio.invalid/api/admin/data",{
        method:"POST",headers:{origin,cookie:"stilledev_dev="+encodeURIComponent(auth),"Content-Type":"application/json"},
        body:JSON.stringify({id,...data})
    }));
}
const quote={action:"crm-send",key,body:"Design and delivery",kind:"quote",amount:1234,email:"other@example.invalid"};
assert.equal((await post(quote,undefined,"")).status,401);
assert.equal((await post(quote,"https://other.invalid")).status,403);
assert.equal((await post({...quote,amount:-3})).status,400);
assert.equal((await post(quote)).status,200);
assert.deepEqual(sent.to,[lead.email]);
assert.match(sent.text,/1234 SEK/);
assert.equal((await post(quote)).status,200);
assert.equal(calls.filter(s=>s==="/emails").length,2);
assert.equal((await post({...quote,body:"Changed"})).status,409);
assert.equal((await post({action:"crm-convert",title:"Booking"})).status,200);
console.log("Contact pipeline passed · spam, capture before notification, owner, origin, price, recipient, duplicate, conversion");
