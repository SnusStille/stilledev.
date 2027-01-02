export { manageOrder } from "./orders.mjs";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { receiveLive } from "./commercial.mjs";
import { receiveTest } from "./sandbox.mjs";
import { createApp } from "./app.mjs";
import { defaults } from "./store.mjs";
import { db } from "../../lib/supabase.mjs";
import { workspaceAccess, slot } from "../../lib/studio.mjs";
import { header, cookie, origin, clientIp } from "../../lib/request.mjs";
import { verifySession } from "../../lib/session.mjs";
import { COOKIE } from "../../lib/release.mjs";

const hash = (v) => createHash("sha256").update(v).digest("hex");
const allowed = new Set("state checkout portal register login google-start google-finish logout delete-account click report read search rename delete save restore export submit ask admin/overview admin/settings admin/user admin/partner".split(" "));

// Only the server can call these RPCs. The snapshot is specific to one session
// and is discarded at the end of the invocation, even on a warm instance.
export function snapshot(records, sid, count, commit) {
  const values = new Map(), versions = new Map(), changes = new Map();
  const key = (area,id) => JSON.stringify([area,id]);
  for (const [a,k,v,rev] of records) {
    values.set(key(a,k),v);
    versions.set(key(a,k),rev);
  }
  const get = (a,k) => values.get(key(a,k)) ?? null;
  const actor = get("sessions",sid)?.id;
  function put(a,k,v) {
    const name=key(a,k);
    if(v===null) values.delete(name);
    else values.set(name,v);
    changes.set(name,[a,k,v,versions.get(name) || null]);
    return v;
  }
  const model = process.env.ANTHROPIC_MODEL?.trim() || "";
  const baseConfig = structuredClone(defaults);
  baseConfig.models.fast={provider:"anthropic",id:model,active:!!model,input:null,output:null};
  return {
    hosted:true, baseConfig, count, get, put,
    rows(a){return [...values].filter(([s])=>JSON.parse(s)[0]===a).map(([,v])=>v)},
    del:(a,k)=>put(a,k,null),
    wipe(a){for (const name of values.keys()) {const [area,k]=JSON.parse(name);if(area===a) put(a,k,null)}},
    transaction(fn){return fn()},
    async flush(){
      if(!changes.size) return true;
      return commit({changes:[...changes.values()],sid,
        session_rev:versions.get(key("sessions",sid)) || null,
        actor_rev:versions.get(key("users",actor)) || null});
    }
  };
}

async function parse(req, raw=false) {
  let data;
  if (typeof req.arrayBuffer === "function") data=Buffer.from(await req.arrayBuffer());
  else if(raw && !req[Symbol.asyncIterator]) {
    if(!Buffer.isBuffer(req.body) && typeof req.body!=="string")throw Error("Raw payload required");
    data=Buffer.from(req.body);
  } else if(!raw && req.body!=null) data=Buffer.isBuffer(req.body)?req.body:Buffer.from(typeof req.body==="string"?req.body:JSON.stringify(req.body));
  else {
    let n=0;
    const chunks=[];
    for await(const part of req) {
      n+=part.length;
      if(n>1600000) throw Error();
      chunks.push(Buffer.from(part));
    }
    data=Buffer.concat(chunks);
  }
  if(data.length>1600000) throw Error();
  return data;
}

async function handle(req,res,action) {
  const fail=(status,error)=>{
    if(!res.headersSent) res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify({error})+"\n");
  };
  try {
    if(req.method==="POST" && ["webhook","stripe-live"].includes(action)){
      if(action==="webhook" && process.env.VERCEL_ENV==="production") return fail(404,"Unavailable.");
      const signature=header(req,"stripe-signature");
      if(!signature||Number(header(req,"content-length"))>512000)return fail(400,"Invalid event.");
      let raw;
      try{raw=await parse(req,true)}catch{return fail(400,"Invalid body.")}
      if(raw.length>512000)return fail(413,"Request too large.");
      const code=await (action==="webhook"?receiveTest:receiveLive)(raw,signature);
      if(code!==200)return fail(code,"Event not accepted.");
      res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});
      return res.end('{"received":true}');
    }
    if(req.method!=="POST" || !allowed.has(action)) return fail(404,"Unavailable.");
    const base=origin(req);
    if (!base.startsWith("https://") || header(req,"origin")!==base ||
        !/^application\/json\b/.test(header(req,"content-type")||""))
      return fail(403,"Open Stilledev in Devmode to use this workspace before launch.");
    const access=await workspaceAccess(req);
    if(!access) return fail(403,"Open Stilledev in Devmode to use this workspace before launch.");
    const admin_view=action.startsWith("admin/");
    if (admin_view && !(verifySession(cookie(req,COOKIE.session))?.role==="owner" &&
      cookie(req,COOKIE.devmode)==="1" && cookie(req,COOKIE.preview)!=="1"))
      return fail(403,"Owner access required.");
    const count=(key,n,t)=>slot(req,"eco/"+key.split(":")[0],n,t);
    if(!(await count("request",140,60)))return fail(429,"Slow down and try again shortly.");
    let ecoBytes,b;
    try {
      ecoBytes=await parse(req);
      b=JSON.parse(ecoBytes);
      if(!b||typeof b!=="object"||Array.isArray(b))throw Error();
    }catch{return fail(400,"Invalid request.")}
    const sid=hash(cookie(req,"__Host-eco_sid")||"");
    const mail=typeof b.email==="string"?b.email.trim().toLowerCase().slice(0,254):"";
    const records=await db.insert("rpc/stille_eco_load",{
      sid,action:action==="google-finish"?"register":action,mail:["login","register"].includes(action)?mail:"",
      item:String(b.id||"").trim().slice(0,64),
      report:String(b.report||"").trim().slice(0,64),admin_view
    });
    const data=snapshot(records,sid,(key,n,t)=>key.startsWith("request:")?true:count(key,n,t),
      input=>db.insert("rpc/stille_eco_commit",input));
    data.publicRelease=access==="public";
    // Resolve only the email from the verified ID token, never the request.
    data.googleAccount = async email => {
      const rows=await db.insert("rpc/stille_eco_load",{sid,action:"login",mail:email,item:"",report:"",admin_view:false});
      const id=rows.find(([area,k])=>area==="emails"&&k===email)?.[2];
      if(!id)return null;
      const user=rows.find(([area,k])=>area==="users"&&k===id)?.[2];
      if(!user)throw Error();
      return user;
    };
    const app=await createApp(data);
    return await app({
      method:"POST",headers:{host:new URL(base).host,origin:base,"content-type":"application/json",cookie:header(req,"cookie")||""},
      socket:{remoteAddress:clientIp(req)},ecoBytes
    },res,new URL("/ecosystem/api/"+action,base));
  }catch{return fail(503,"Stilledev could not open this workspace. Please try again.")}
}

// Preserve streaming on both Vercel Node and Web Request runtimes.
export function run(req,res,action){
  if(typeof res?.writeHead==="function")return handle(req,res,action);
  return new Promise(resolve=>{
    let stream;
    const headers=new Headers(),out=new EventEmitter();
    out.setHeader=(k,v)=>headers.set(k,v);
    out.removeHeader=(k)=>headers.delete(k);
    out.writeHead=(status,h)=>{
      out.headersSent=true;
      for(const [k,v] of Object.entries(h))headers.set(k,v);
      resolve(new Response(new ReadableStream({
        start(c){stream=c},
        cancel(){out.destroyed=true;out.emit("close")}
      }),{status,headers}));
    };
    out.write=chunk=>{if(!out.destroyed)stream.enqueue(Buffer.from(chunk))};
    out.end=chunk=>{if(chunk)out.write(chunk);if(!out.destroyed)stream.close();out.writableEnded=true;};
    handle(req,out,action);
  });
}
