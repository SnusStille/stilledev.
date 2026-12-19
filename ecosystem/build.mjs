import {build} from "esbuild";
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {commercialConfig,inspectBilling} from "./server/commercial.mjs";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
// No writes or credential values in deployment logs. A missing payment
// configuration should not prevent the rest of the site from deploying.
if(process.env.VERCEL_ENV==="production"){
  const cfg=commercialConfig();
  let state="missing restricted key";
  if(process.env.BUDAI_LIVE_KEY){
    state="invalid configuration";
    if(cfg){
      try{ state=await inspectBilling(cfg); }
      catch(error){
        state=error.statusCode===403?"restricted key permissions":error.statusCode===401?"authentication failed":"Stripe lookup unavailable";
      }
    }
  }
  console.log("BudAI Stripe checks · "+state+" · new subscriptions "+(cfg?.selling?"enabled":"off"));
  if(process.env.BUDAI_LIVE_SALES==="enabled" && (!cfg?.selling||state!=="verified"))
    throw Error("The requested live billing activation could not be verified.");
}
mkdirSync("../dist/ecosystem",{recursive:true});
const html=readFileSync("client/index.html","utf8")
  .replace("Development preview","Stilledev Labs").replace("About this preview","About BudAI");
writeFileSync("../dist/ecosystem/index.html",html);
copyFileSync("client/style.css","../dist/ecosystem/style.css");
await build({absWorkingDir:process.cwd(),entryPoints:["client/app.js"],bundle:true,minify:true,format:"esm",target:"es2022",define:{__STILLE_HOSTED__:"true"},outfile:"../dist/ecosystem/app.js"});
await build({absWorkingDir:process.cwd(),entryPoints:["server/hosted.mjs"],bundle:true,format:"esm",platform:"node",target:"node22",external:["esbuild"],banner:{js:'import {createRequire as __req} from "node:module";const require=__req(import.meta.url);'},outfile:"../ecosystem/runtime.mjs"});
