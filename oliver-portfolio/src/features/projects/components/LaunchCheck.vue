<script setup lang="ts">
import {computed,ref,onMounted,onUnmounted,watch} from 'vue';
import {orbitFrame} from './launchOrbit';
const products=['Website','Store','App'] as const;
type Product=typeof products[number];
const selected=ref<Product>('Website');
const checks={
  Website:['Send a test enquiry','Check the form on a phone and confirm the message arrives in the right inbox.'],
  Store:['Place and refund a test order','Use a sandbox. Check the total, confirmation email and refund record.'],
  App:['Run a clean installation','Create a test account, sign out, sign back in and check recovery.']
};
const tasks=computed(()=>[
  ['Define the first action','Ask someone new to find the main action without any hints.'],
  ['Test a small screen','Try a real phone, enlarge the text and navigate with the keyboard.'],
  checks[selected.value],
  ['Check data choices','Check what you collect, explain why and try declining optional tracking.'],
  ['Practise a rollback','Restore a backup in a test environment and name the person who handles issues.'],
  ['Prepare the handover','Record who owns renewals, enquiries and alerts after launch.']
]);
const completed=ref<Record<Product,number[]>>({Website:[],Store:[],App:[]});
const done=computed(()=>completed.value[selected.value]);
const next=computed(()=>tasks.value.findIndex((_,i)=>!done.value.includes(i)));
const progress=computed(()=>done.value.length/tasks.value.length);
const date=ref('');
const stamp=(d:Date)=>d.toISOString().slice(0,10).replace(/-/g,'');
const today=new Date();
const minimum=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
function download(name:string,data:string,type:string) {
  const a=document.createElement('a');
  a.download=name;a.href=URL.createObjectURL(new Blob([data],{type}));a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function exportPlan(){
  download('launch-check.md',['# Stilledev / Launch Check / '+selected.value,
    date.value?'Target date '+date.value:'',...tasks.value.map(([label,detail],i)=>
      '- ['+(done.value.includes(i)?'x':' ')+'] '+label+'\n  '+detail
    )].join('\n\n'),'text/markdown;charset=utf-8');
}
function calendar(){
  const target=Date.parse(date.value+'T00:00:00Z');
  if(!Number.isFinite(target)||date.value<minimum||next.value<0)return;
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Stilledev//Launch Check//EN'];
  tasks.value.forEach(([label],i)=>{
    if(done.value.includes(i))return;
    const day=Math.max(target-86400000*(tasks.value.length-i),Date.parse(minimum+'T00:00:00Z'));
    lines.push('BEGIN:VEVENT','UID:lc-'+selected.value+'-'+i+'-'+date.value+'@stilledev.se',
      'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
      'DTSTART;VALUE=DATE:'+stamp(new Date(day)),'DTEND;VALUE=DATE:'+stamp(new Date(day+86400000)),
      'TRANSP:TRANSPARENT','SUMMARY:'+selected.value+' / '+label,'END:VEVENT');
  });
  download('launch-check.ics',[...lines,'END:VCALENDAR',''].join('\r\n'),'text/calendar;charset=utf-8');
}
const dial=ref<HTMLCanvasElement>();
let dispose=()=>{};
onMounted(()=>{
  const canvas=dial.value!,ctx=canvas.getContext('2d');
  if(!ctx)return;
  let frame=0,previous=0,angle=0,visible=false;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(now:number){
    frame=0;
    if(document.hidden||!visible)return;
    if(!reduce.matches)frame=requestAnimationFrame(draw);
    if(!reduce.matches&&now-previous<40)return;
    if(!reduce.matches)angle+=Math.min(.08,(now-previous)*.001)*.32;
    previous=now;
    orbitFrame(ctx!,angle,progress.value,progress.value*.26);
  }
  function wake(){cancelAnimationFrame(frame);previous=0;frame=requestAnimationFrame(draw)}
  const observer=new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting;wake()});
  observer.observe(canvas);
  document.addEventListener('visibilitychange',wake);reduce.addEventListener('change',wake);
  watch(progress,wake);
  dispose=()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',wake);reduce.removeEventListener('change',wake)};
});
onUnmounted(()=>dispose());
</script>
<template>
  <section class="launch">
    <div class="instrument">
      <div class="eyebrow">04 &nbsp; / &nbsp; Stilledev Labs</div>
      <h1>Launch <em>Check</em></h1>
      <p>Six checks before you go live. Pick your project and mark what you’ve verified.</p>
      <div class="orbit"><canvas width="840" height="840" ref="dial" aria-hidden="true"></canvas>
        <output aria-live="polite">{{ done.length }} / 6</output>
      </div>
    </div>
    <div class="planner">
      <div class="options" role="group" aria-label="Project type">
        <button v-for="name in products" :key="name" :aria-pressed="name===selected" @click="selected=name">{{ name }}</button>
      </div>
      <label v-for="([title,detail],i) in tasks" :key="selected+i" class="task">
        <input type="checkbox" v-model="completed[selected]" :value="i" />
        <span>{{ title }}<small>{{detail}}</small></span>
      </label>
      <div class="handover">
        <a v-if="next>=0" :href="'/ecosystem/#launch='+selected+'-'+next">Ask BudAI about step {{ next+1 }} →</a>
        <strong v-else>All six checked. Save your handover.</strong>
        <button class="save" @click="exportPlan">Save checklist ↓</button>
      </div>
      <details v-if="next>=0"><summary>Schedule my remaining checks</summary>
        <p>One per day before launch. Earlier checks move to today if time is short.</p>
        <form @submit.prevent="calendar">
          <label>Launch date <input v-model="date" type="date" required :min="minimum" max="9999-12-30" /></label>
          <button type="submit">Save calendar ↓</button>
        </form>
      </details>
      <small>This self-check stays on this page. Save a copy before leaving.</small>
    </div>
  </section>
</template>
<style scoped>
.launch{width:min(1190px,91vw);padding:clamp(110px,13vh,165px) 0 72px;margin:auto;display:grid;grid-template-columns:1fr 1.04fr;gap:6%;color:#e6f4f3;align-items:start;line-height:1.45}
.instrument{position:sticky;top:118px}
.eyebrow,output,.options,summary,.handover,form{font:14px/1.35 nbarchitekt,monospace}
.eyebrow{color:#8fbbb5;text-transform:uppercase;letter-spacing:.1em}
h1{font-size:clamp(46px,6.1vw,86px);font-weight:400;line-height:1.07;letter-spacing:-.06em;margin:20px 0}
em,.handover a,strong{font-style:normal;color:#acede0}
p,small{ text-transform:none;font-size:clamp(14px,1.17vw,17px);color:#abbdc5;max-width:42ch}
.orbit{display:grid;place-items:center;width:min(100%,54vh);margin:8px auto 0}
canvas,output{grid-area:1/1}
canvas{width:100%;height:auto}
output{font-size:clamp(17px,1.5vw,25px)}
.options{display:flex;padding:5px;border:1px solid #284149;border-radius:32px;margin-bottom:12px}
button,input,summary,.task{cursor:pointer}
button{color:inherit;min-height:44px;padding:8px 16px;border-radius:28px;background:#1a3037;border:0}
.options button{flex:1;background:none}
button[aria-pressed=true],button.save{background:#b4eddf;color:#09201f}
button:hover,a:hover,summary:hover{filter:brightness(1.2)}
.task{display:flex;align-items:flex-start;gap:18px;padding:17px 0;border-bottom:1px solid #213039;font-size:clamp(18px,1.45vw,22px)}
.task small{display:block;font-size:14px;margin-top:3px;max-width:54ch}
.task:has(:checked) span{color:#86c5b9}
.task input{appearance:none;display:grid;place-items:center;box-sizing:border-box;border:1px solid #568184;background:#0e2024;border-radius:50%;width:23px;height:23px;margin:3px 0 0;flex:none}
.task input:checked{background:#a6efdb;border-color:#a6efdb}
.task input:checked::after{content:"";width:10px;height:5px;border:solid #0f2828;border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}
.task input:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid #bbf7e3;outline-offset:3px}
.handover,form{display:flex;gap:14px;align-items:center;justify-content:space-between;margin:22px 0;flex-wrap:wrap}
details{margin:0 0 18px;font-size:14px}summary{padding:10px 0}form input{color-scheme:dark;display:block;padding:10px;border:1px solid #486464;border-radius:9px}
.planner>small{font-size:13px}
@media(max-width:850px){.launch{display:block;max-width:600px;padding-top:100px}.instrument{position:static}.orbit{width:min(58vw,245px)}h1{margin:12px 0}.options button{padding-inline:6px}.handover{gap:18px}.task{padding:15px 0;gap:12px}}
</style>
