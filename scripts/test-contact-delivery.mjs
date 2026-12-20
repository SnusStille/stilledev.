// Exercise the actual contact handler with a local provider double. No customer data or outgoing mail.
import assert from "node:assert/strict";
import handler from "../api/conversation.mjs";
const sent=[];
process.env.RESEND_API_KEY="fixture";
process.env.CONTACT_FROM_EMAIL="contact@example.org";
delete process.env.SUPABASE_URL;
const requestId="01234567-aaaa-4444-9999-0123456789ab";
let ok=true;
globalThis.fetch=async (url,options)=>{
    assert.equal(url,"https://api.resend.com/emails");
    assert.equal(options.headers["Idempotency-Key"],requestId);
    sent.push(JSON.parse(options.body));
    return Response.json({}, {status:ok?200:502});
};
async function submit(email,origin="https://studio.invalid"){
    const req={method:"POST",url:"/api/conversation",headers:{origin,host:"studio.invalid","content-type":"application/json"},
        body:{name:"QA",message:"Can we arrange a call?",email,mode:"private",requestId}};
    const res={setHeader(){},status(s){this.code=s;return this;},json(body){this.body=body;}};
    await handler(req,res);
    return res.code;
}
assert.equal(await submit("invalid"),400);
assert.equal(await submit("example@example.org","https://other.invalid"),403);
assert.equal(sent.length,0);
assert.equal(await submit("visitor@example.org"),200);
assert.deepEqual(sent[0].to,["info@stilledev.se"]);
assert.equal(sent[0].reply_to,"visitor@example.org");
assert.match(sent[0].text,/Can we arrange a call/);
ok=false;
assert.equal(await submit("visitor@example.org"),502);
console.log("Contact delivery · recipient, reply address, provider error and input guards");
