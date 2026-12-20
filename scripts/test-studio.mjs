import assert from "node:assert/strict";
import conversation from "../api/conversation.mjs";
import admin from "../api/admin/data.mjs";
import {createSession} from "../lib/session.mjs";
import {estimate} from "../lib/budai.mjs";

Object.assign(process.env,{
    SUPABASE_URL:"https://database.invalid",SUPABASE_SERVICE_ROLE_KEY:"test-only",
    STILLEDEV_SESSION_SECRET:"only-this-test-process".repeat(3),STILLEDEV_PRELAUNCH_MODE:"locked",
    ANTHROPIC_API_KEY:"fake-key",ANTHROPIC_MODEL:"test",CONTACT_FROM_EMAIL:"test@example.org",RESEND_API_KEY:"mock"
});
const owner="stilledev_dev="+createSession()+"; stilledev_devmode=1";
const dev="stilledev_dev="+createSession(Date.now(),{role:"dev",subject:"test"});
const url="https://studio.invalid";
const post=(body,cookie="",origin=url,handler=conversation)=>handler(new Request(url+"/api/conversation?studio=1",{
    method:"POST",headers:{origin,cookie,"Content-Type":"application/json"},body:JSON.stringify(body)
}));
let row,submitted,mail,allowed=true,answers=0;
const id="11111111-1111-1111-1111-111111111111";
globalThis.fetch=async (uri,options)=>{
    const u=new URL(uri);
    const data=options.body && JSON.parse(options.body);
    const json=Response.json;
    if(u.hostname==="api.anthropic.com"){
        if(data.tools[0].input_schema.properties.problem) {
            assert(data.system.includes("passwords"));
            const complete=data.messages.length>1;
            return json({content:[{type:"tool_use",name:"update",input:{
                problem:"Connect domain",device:"Unsure",timing:"This week",budget:complete?"250 SEK":"",
                reply:complete?"Review your request.":"What is your budget?"
            }}]});
        }
        answers++;
        assert.equal(data.messages.length,answers===1?1:3);
        return json({content:[{type:"tool_use",name:"update",input:{
            idea:"A 2D puzzle game",experience:"Quiet and tactile",features:"Save progress",integrations:"None",platform:"Web and desktop",budget:"Flexible",
            timing:answers===1?"":"March",extras:["cms","cms"],reply:answers===1?"Which platforms?":"Review your project brief."
        }}]});
    }
    if(u.hostname==="api.resend.com"){mail=data;return json({ok:true});}
    switch(u.pathname.split("/").pop()){
        case "site_config":case "dev_access":return json([]);
        case "stille_slot":return json(allowed);
        case "stille_threads":
            if(options.method==="POST") row={...data,id};
            if(options.method==="PATCH") Object.assign(row,data);
            return json(options.method==="POST"||u.searchParams.get("token_hash")==="eq."+row?.token_hash?[row]:[]);
        case "stille_submit":
            assert.equal(data.p_hash,row.token_hash);
            row.token_hash=null;
            submitted=data;
            return json(id);
        case "stille_requests":
            return json([{thread_id:id,stille_threads:row}]);
        default:throw Error("unexpected network call");
    }
};
const msg={action:"message",revision:0,notice:true,message:"My idea\n  with spacing <svg>."};
for(const cookie of ["",owner+"; stilledev_preview=1",dev])assert.equal((await post(msg,cookie)).status,403);
assert.equal((await post(msg,owner,"https://other.invalid")).status,403);
assert.equal((await post({...msg,message:"x".repeat(1601)},owner)).status,400);
allowed=false;
assert.equal((await post(msg,owner)).status,429);
allowed=true;
assert.equal(answers,0);
process.env.STILLEDEV_PRELAUNCH_MODE="live";
const first=await post(msg);
assert.equal(first.status,200);
const session=first.headers.get("set-cookie");
assert.match(session,/HttpOnly; Secure; SameSite=Strict/);
const cookie=session.split(";")[0];
assert.ok(!cookie.includes(row.token_hash));
assert.equal((await first.json()).estimate,null);
assert.equal((await (await post({action:"resume"})).json()).transcript.length,0);
const resume=await (await post({action:"resume"},cookie)).json();
assert.equal(resume.transcript[0].content,msg.message);
assert.equal(resume.token_hash,undefined);
assert.equal((await post(msg,cookie)).status,409);
const next=await (await post({...msg,message:"March",revision:1},cookie)).json();
assert.deepEqual(next.estimate,{service:"custom-development",pricing:"manual",scope:"A 2D puzzle game"});
assert.throws(()=>estimate(["unknown"]));
const submit={action:"submit",revision:2,email:"test@example.org",name:"Example",estimate:{min:1}};
assert.equal((await post(submit,cookie)).status,400);
submit.confirm=true;
assert.equal((await post({...submit,email:"bad"},cookie)).status,400);
assert.equal((await post(submit,cookie)).status,200);
assert.equal(submitted.p_email,submit.email);
assert.ok(!mail.text.includes(submit.email));
assert.equal((await post(submit,cookie)).status,409);
const read={action:"brief-read",id};
assert.equal((await post(read,dev,url,admin)).status,401);
const result=await (await post(read,owner,url,admin)).json();
assert.equal("transcript" in result.row.stille_threads,false);
assert.deepEqual(result.row.stille_threads.specification,next.specification);
assert.equal(result.row.stille_threads.estimate.pricing,"manual");
const fix={...msg,service:"quick-fixes",message:"Help with my domain"};
assert.equal((await post({...fix,service:"x"})).status,400);
const draft=await post(fix,cookie);
assert.equal((await draft.json()).estimate,null);
const fixCookie=draft.headers.get("set-cookie").split(";")[0];
assert(fixCookie.startsWith("__Host-stille-fix="));
assert.equal((await (await post({action:"resume"},fixCookie.replace("-fix=","-brief="))).json()).revision,0);
assert.equal((await post({...submit,revision:1,service:fix.service},fixCookie)).status,400);
const profile=await (await post({...fix,revision:1,message:"250 SEK"},fixCookie)).json();
assert.deepEqual(profile.estimate,{service:fix.service,pricing:"manual"});
assert.equal((await post({...submit,service:fix.service},fixCookie)).status,200);
assert.match(mail.subject,/Quick Fixes/);
assert(!mail.text.includes(submit.email));
assert.equal((await (await post(read,owner,url,admin)).json()).row.stille_threads.specification.budget,"250 SEK");
console.log("Studio checks passed · release gate, input, quota, isolation, transcript, pricing, confirmation, notification and owner access");
