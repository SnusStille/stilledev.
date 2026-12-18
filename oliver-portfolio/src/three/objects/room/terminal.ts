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
const tokens = /(\b(?:export|const|function|return|as|cos|sin|stille|Math|abs|number)\b|\d+(?:\.\d+)?)/g;
const palette={kw:"#ff97c3",fn:"#74eadc",num:"#ffc479",plain:"#d6edff"};
function tone(token:string) {
  if(/^(export|const|function|as|return)$/.test(token))return "kw";
  if(/^(cos|sin|abs|stille|Math)$/.test(token))return "fn";
  return /^(\d|number)/.test(token)?"num":"plain";
}
// The same module drives the preview, the desk and the enlarged editor.
// Build text nodes once per changed prefix, keeping raw code out of HTML.
function editor(end:number) {
  const panel=document.querySelector<HTMLPreElement>(".screen-view pre");
  if(!panel || panel.dataset.end===String(end))return;
  panel.dataset.end=String(end);
  const fragment=document.createDocumentFragment();
  function piece(text:string,css:string) {
    const span=document.createElement("span");
    span.textContent=text; span.className=css; fragment.append(span);
  }
  code.slice(0,end).split("\n").forEach((row,i)=>{
    if(i)fragment.append("\n");
    piece(String(i+1),"number");
    for(const text of row.split(tokens))piece(text,tone(text));
  });
  panel.replaceChildren(fragment);
}
function paint() {
  const phase = elapsed * .68 + offset.value;
  const glass=ctx.createRadialGradient(265,180,8,265,185,320);
  glass.addColorStop(0,"#123650");glass.addColorStop(1,"#040e1b");
  ctx.fillStyle=glass;
  ctx.fillRect(0,0,1080,360);
  ctx.fillStyle="#101e30";ctx.fillRect(540,0,540,50);
  ctx.font = "bold 18px monospace";
  ctx.fillStyle="#b9d1e6";
  ctx.fillText("STILLEDEV   /   "+pattern.value.toUpperCase(), 25, 34);
  ctx.fillText("stille.ts",628,33);
  ctx.fillStyle="#89f8db";
  ctx.fillText("TS",578,33);
  ctx.fillRect(553,47,212,3);
  for(let i=0;i<3;i++){
    ctx.fillStyle=["#ff9b96","#ffd782","#7cead5"][i]!;
    ctx.beginPath();ctx.arc(985+i*27,26,6,0,Math.PI*2);ctx.fill();
  }
  for(let y=64;y<344;y+=22)for(let x=14;x<535;x+=22){
    ctx.fillStyle="#9fddff33";ctx.fillRect(x,y,1.8,1.8);
  }
  ctx.save();
  ctx.translate(247,188);
  ctx.scale(1.22,1.22);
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
    ctx.strokeStyle = i === 0 ? "#affff5" : i<11 ? "#168e96ab" : "#b469305f";
    ctx.lineWidth=i===0 ? 3 : 1.4;
    ctx.stroke();
  }
  ctx.restore();
  const end = still.matches ? code.length : Math.min(code.length, 88+Math.floor(elapsed*18)%(code.length+22));
  const rows = code.slice(0,end).split("\n");
  ctx.fillStyle="#102837";ctx.fillRect(542,59+35*(rows.length-1),538,35);
  ctx.font="bold 20px monospace";
  rows.forEach((line,i)=>{
    const y=84+i*35;
    ctx.fillStyle=i===rows.length-1?"#baefe4":"#67869d";
    ctx.fillText(String(i+1),558,y);
    let x=590;
    for(const token of line.split(tokens)) {
      ctx.fillStyle=palette[tone(token)];
      ctx.fillText(token,x,y);
      x+=ctx.measureText(token).width;
    }
    if(i===rows.length-1 && !still.matches && elapsed%1<.76) ctx.fillRect(x+2,y-17,3,21);
  });
  ctx.fillStyle="#103d4e";ctx.fillRect(540,323,540,37);
  ctx.fillStyle="#b6f9ee";ctx.font="17px monospace";
  ctx.fillText("main",565,347);
  ctx.fillText("Ln "+rows.length+"   Col "+(rows.at(-1)!.length+1)+"    TypeScript",785,347);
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
    if(!art.value)editor(end);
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
