import {build} from "esbuild";
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
mkdirSync("../dist/ecosystem",{recursive:true});
const html=readFileSync("client/index.html","utf8")
  .replace("Development preview","Stilledev Labs").replace("About this preview","About BudAI");
writeFileSync("../dist/ecosystem/index.html",html);
copyFileSync("client/style.css","../dist/ecosystem/style.css");
await build({absWorkingDir:process.cwd(),entryPoints:["client/app.js"],bundle:true,minify:true,format:"esm",target:"es2022",define:{__STILLE_HOSTED__:"true"},outfile:"../dist/ecosystem/app.js"});
await build({absWorkingDir:process.cwd(),entryPoints:["server/hosted.mjs"],bundle:true,format:"esm",platform:"node",target:"node22",external:["esbuild"],banner:{js:'import {createRequire as __req} from "node:module";const require=__req(import.meta.url);'},outfile:"../ecosystem/runtime.mjs"});
