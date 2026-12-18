import { Box3, CanvasTexture, LinearFilter, Mesh, type BufferGeometry } from "three";
import { ref } from "vue";
import { raycast } from "../../utils/raycast";
import type { ClickableBox3 } from "../../types";
import { tide, projection, type Pattern } from "./tide";
import source from "./stille.ts?raw";
import { stille } from "./stille";
import { sceneWeights } from "../../../animations/scenes";

// The editor and its output share one unlit atlas and the actual imported
// module. Neither a remote editor nor evaluating user input is required.
export const code = source.trimEnd();
export const editorOpen = ref(false);
export const paused = ref(false);
export const offset = ref(0);
export const pattern = ref<Pattern>("Tide");
export function projectPrint() {
  projection.pattern=pattern.value;
  projection.phase=elapsed*.68+offset.value;
  projection.revision++;
}
const still = matchMedia("(prefers-reduced-motion: reduce)");
export const art = ref(false);
export function openScreen(design:boolean) {
  art.value=design;
  editorOpen.value=true;
}
const screens = [false,true].map(design=>{
  const hit:ClickableBox3=new Box3();
  hit.hoverSound="hover";
  hit.onClick=()=>openScreen(design);
  return {hit,local:new Box3()};
});
const surface = document.createElement("canvas");
surface.width = 1080;
surface.height = 360;
const ctx = surface.getContext("2d")!;
let texture: CanvasTexture | null = null;
let elapsed = 0, last = 0;
const tokens = /(\b(?:export|const|function|return|as)\b|\b(?:cos|sin|stille)\b|\d+|number)/g;

function paint() {
  const phase = elapsed * .68 + offset.value;
  ctx.fillStyle = "#071421";
  ctx.fillRect(0,0,1080,360);
  ctx.font = "16px monospace";
  ctx.fillStyle="#a5c4db";
  ctx.fillText("01  /  STILLEDEV   •   "+pattern.value.toUpperCase(), 26, 34);
  ctx.fillText("02  /  stille.ts", 568, 34);
  ctx.fillStyle = "#5affd3";
  ctx.fillRect(567,48,143,2);
  ctx.fillRect(1018,23,11,11);
  ctx.save();
  ctx.translate(270,193);
  ctx.strokeStyle = "#36475a";
  ctx.setLineDash([2,10]);
  for(const radius of [59,108,151]) {
    ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalCompositeOperation="lighter";
  for (let i=20;i>=0;i--) {
    ctx.beginPath();
    for(let k=0;k<=180;k++) ctx.lineTo(...tide(k*Math.PI/90,phase-i*.075,pattern.value));
    ctx.strokeStyle = i === 0 ? "#affff5" : i<11 ? "#168e9640" : "#b4693038";
    ctx.lineWidth=i===0 ? 2 : 1;
    ctx.stroke();
  }
  ctx.restore();
  const end = still.matches ? code.length : Math.min(code.length, 45+Math.floor(elapsed*15)%(code.length+32));
  const rows = code.slice(0,end).split("\n");
  ctx.font = "17px monospace";
  rows.forEach((line,i)=>{
    const y=95+i*32;
    ctx.fillStyle="#638094";
    ctx.fillText(String(i+1),564,y);
    let x=595;
    for (const token of line.split(tokens)) {
      ctx.fillStyle= /^(export|const|function|as|return)$/.test(token)?"#f59dca":
        /^(cos|sin|stille)$/.test(token)?"#70f9e4":/^(\d+|number)$/.test(token)?"#ffd482":"#d6edff";
      ctx.fillText(token,x,y);
      x+=ctx.measureText(token).width;
    }
    if(i===rows.length-1 && !still.matches && elapsed%1<.76) ctx.fillRect(x+2,y-15,2,18);
  });
  ctx.fillStyle="#134755";ctx.fillRect(540,324,540,36);
  ctx.fillStyle="#a4e7e4";ctx.fillText("STILLEDEV                             TS",567,347);
  if(texture) texture.needsUpdate = true;
  if(editorOpen.value && art.value) projectPrint();
  if(editorOpen.value) {
    const target = document.querySelector<HTMLCanvasElement>("#tide-output");
    const preview=target?.getContext("2d");
    if(preview && art.value)preview.drawImage(surface,0,0,540,360,0,0,540,360);
    if(preview && !art.value){
      preview.fillStyle="#071421";
      preview.fillRect(0,0,540,360);
      preview.save();
      preview.translate(270,180);
      preview.scale(.86+.14*Math.cos(phase),1);
      preview.strokeStyle="#a5efed";
      preview.lineWidth=4;
      preview.beginPath();preview.arc(0,0,126,0,Math.PI*2);preview.stroke();
      preview.beginPath();
      for(let k=-100;k<=100;k++)preview.lineTo(...stille(k/100));
      preview.lineWidth=34;
      preview.lineCap="round";
      const foil=preview.createLinearGradient(-40,-80,60,90);
      foil.addColorStop(0,"#fff");foil.addColorStop(.38,"#87b1c7");foil.addColorStop(.7,"#defcf3");foil.addColorStop(1,"#86a2b1");
      preview.strokeStyle=foil;preview.stroke();preview.restore();
    }
    target?.parentElement?.querySelector("pre")?.replaceChildren(code.slice(0,end));
  }
}
// Save the current curves as real editable vector paths. No canvas capture,
// clipboard access, customer data or network requests.
export function saveTide(){
  const phase = elapsed * .68 + offset.value;
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-145 -145 290 290" width="1160" height="1160"><title>Stilledev · '+pattern.value+'</title><rect x="-145" y="-145" width="290" height="290" fill="#071421"/>';
  for (let i=20;i>=0;i--){
    const ink=i===0?"#affff5":i<11?"#168e96":"#b46930";
    let path="";
    for(let k=0;k<=180;k++) {
      const [x,y]=tide(k*Math.PI/90,phase-i*.075,pattern.value);
      path+=(k?"L":"M")+x.toFixed(2)+" "+y.toFixed(2);
    }
    svg+='<path d="'+path+'Z" fill="none" stroke="'+ink+'" stroke-opacity="'+(i===0?1:.5)+'" stroke-width="'+(i===0?1.7:.8)+'"/>';
  }
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([svg+"</svg>"],{type:"image/svg+xml"}));
  link.download="stilledev-"+pattern.value.toLowerCase()+".svg";
  link.click();
  const url=link.href;
  window.setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function init(panels:BufferGeometry[]){
  texture = new CanvasTexture(surface);
  texture.flipY=false;
  texture.generateMipmaps=false;
  texture.minFilter=LinearFilter;
  screens.forEach(({hit,local},i)=>{
    const panel=panels[i]!;
    panel.computeBoundingBox();
    local.copy(panel.boundingBox!);
    if(!raycast.boxesToCheck.includes(hit))raycast.boxesToCheck.push(hit);
  });
  paint();
  return texture;
}
function tick(mesh:Mesh, typing:boolean) {
  const hidden=document.hidden || sceneWeights.hero < .85;
  for(const {hit,local} of screens) {
    if(hidden || editorOpen.value)hit.makeEmpty();
    else hit.copy(local).applyMatrix4(mesh.matrixWorld);
  }
  if(hidden)return;
  const now=performance.now();
  if (still.matches || paused.value || (!typing && !editorOpen.value)) {last=now;return;}
  if(now-last<(editorOpen.value?42:100)) return;
  elapsed+=Math.min(.2,(now-last)/1000);
  last=now;
  paint();
}
function destroy(){
  for(const {hit} of screens) {
    const index=raycast.boxesToCheck.indexOf(hit);
    if(index>=0) raycast.boxesToCheck.splice(index,1);
  }
  editorOpen.value=false;
  texture?.dispose();
  texture=null;
}
export const terminal={init,tick,destroy,paint};
