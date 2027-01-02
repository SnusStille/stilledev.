<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { projectIds, projectNumber } from "../../../content/projects";
import { locale } from "../../../i18n/store";
import { projectVisible } from "../../../composables/useRouteObserver";
import Link from "../../../components/Link.vue";
import { renderer } from "../../../three/core/renderer";
import { raycast } from "../../../three/utils/raycast";

const viewer = ref<HTMLDialogElement>();
const shown = ref(false);
const index = ref(0);
const german = computed(() => locale.value === "de");
const tr = (en: string, de: string) => german.value ? de : en;
const templates = ref(false);
const designs = computed(() => [
  {name:"Orbit", type:tr("Sound studio","Tonstudio"), color:"#83fbd9"},
  {name:"Dune", type:tr("Ceramics","Keramik"), color:"#ed9165"},
  {name:"Summit", type:tr("Trail guide","Wanderführer"), color:"#ffd368"}
]);
const items = computed(() => ({
  budai: {
    title: "BudAI", color: "#8df5dc", type: tr("AI assistant","KI-Assistent"),
    text: tr("Ask a question, plan an app or turn an idea into a website you can edit and take with you.","Frag BudAI, plane eine App oder gestalte eine Website, die du bearbeiten und herunterladen kannst."),
    action: tr("Open BudAI","BudAI öffnen"), href: "/ecosystem/?mode=chat"
  },
  "custom-websites": {
    title: "Custom Development", color: "#94cdff", type: tr("Made to order","Maßarbeit"),
    text: tr("Bring a website, game or software idea. Work out the scope with BudAI before Oliver reviews your brief.","Plane eine Website, ein Spiel oder Software mit BudAI. Oliver prüft anschließend dein Briefing."),
    action: tr("Start a brief","Briefing starten"), href: "/ecosystem/?mode=custom"
  },
  "quick-fixes": {
    title: "Quick Fixes", color: "#ffd584", type: tr("IT support","IT-Hilfe"),
    text: tr("Get help with a broken domain, missing mail or a slow laptop. Describe the issue and set your budget.","Ob Domain, E-Mail oder langsamer Laptop – beschreibe dein Problem und gib dein Budget an."),
    action: tr("Describe an issue","Problem beschreiben"), href: "/ecosystem/?mode=quick"
  },
  "launch-check": {
    title: "Launch Check", color: "#cdb5ff", type: tr("Release planner","Startplaner"),
    text: tr("Run six checks for a site, shop or app. Save your list and put unfinished steps on your calendar.","Prüfe sechs Punkte für deine Website, deinen Shop oder deine App. Speichere die Liste und plane offene Aufgaben."),
    action: tr("Open checklist","Checkliste öffnen"), href: ""
  },
  stillemaklarna: {
    title: "StilleMäklarna", color: "#ffb8a2", type: tr("Property · Concept","Immobilien · Konzept"),
    text: tr("Explore a real estate concept for Helsingborg. See how the property, the agent and the first enquiry fit together.","Entdecke das Immobilienkonzept für Helsingborg – vom Objekt über die Maklerin bis zur ersten Anfrage."),
    action: tr("View concept","Konzept ansehen"), href: ""
  }
}));
const slug = computed(() => projectIds[index.value]!);
const active = computed(() => items.value[slug.value]);
const detail = computed(() => "/oliver-stille/project/" + slug.value);
const object = (id: string) => "/assets/meta/objects/"+id+".webp";
function move(by: number) {
  if (templates.value) return;
  index.value = (index.value + by + projectIds.length) % projectIds.length;
}
function open() {
  const panel = viewer.value;
  if (!panel) return;
  templates.value = false;
  shown.value = true;
  panel.showModal();
  panel.scrollTop = 0;
  renderer.setCovered(true);
  raycast.setActive(false);
}
function release() {
  if (!shown.value) return;
  shown.value = false;
  renderer.setCovered(false);
  raycast.setActive(!projectVisible.value);
}
function close() { viewer.value?.close(); }
watch(projectVisible, visible => { if (visible) close(); });
onBeforeUnmount(release);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let start: { x:number; y:number; id:number } | undefined;
function grab(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return;
  start = {x:e.clientX, y:e.clientY, id:e.pointerId};
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function swipe(e: PointerEvent) {
  if (start?.id !== e.pointerId) return;
  const dx = e.clientX-start.x;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY-start.y)) move(dx<0 ? 1 : -1);
  start = undefined;
}
function clearLight(e: PointerEvent) {
  const stage = e.currentTarget as HTMLElement;
  stage.style.removeProperty("--pitch");
  stage.style.removeProperty("--yaw");
}
function light(e: PointerEvent) {
  if (motion.matches || e.pointerType !== "mouse") return;
  const stage = e.currentTarget as HTMLElement;
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty("--pitch", (0.5-(e.clientY-rect.top)/rect.height)*26+"deg");
  stage.style.setProperty("--yaw", ((e.clientX-rect.left)/rect.width-.5)*36+"deg");
}
</script>

<template>
  <div class="lab-actions">
    <button type="button" aria-haspopup="dialog" @click="open">
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M2 5l8-4 8 4-8 4zM2 10l8 4 8-4M2 15l8 4 8-4"/>
      </svg>{{ tr("Explore Labs","Labs entdecken") }}
    </button>
    <a href="/ecosystem/?mode=build#playground">Playground <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13 13 3M4 3h9v9"/></svg></a>
  </div>
  <Teleport to="body">
    <dialog ref="viewer" class="lab-gallery" aria-label="Stilledev Labs" data-lenis-prevent
      :style="{ '--gem': templates ? '#8df5dc' : active.color }" @close="release" @click.stop @click.self="close" @wheel.stop @touchmove.stop
      @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)">
      <div v-if="shown" class="shell">
        <div class="top">
          <span><img :src="'/assets/meta/stilledev-icon.svg'" alt="" width="31" height="31">Stilledev Labs</span>
          <div class="gallery-mode" role="group" :aria-label="tr('Explore Labs','Labs entdecken')">
            <button type="button" :aria-pressed="!templates" @click="templates=false">{{ tr("Projects","Projekte") }}</button>
            <button type="button" :aria-pressed="templates" @click="templates=true">{{ tr("Templates","Vorlagen") }}</button>
          </div>
          <button type="button" autofocus :aria-label="tr('Close','Schließen')" @click="close">×</button>
        </div>
        <div v-if="templates" class="templates">
          <small>BudAI　/　Playground</small>
          <h2>{{ tr("Pick a starting point", "Vorlage wählen") }}<b>.</b></h2>
          <p>{{ tr("Choose your colours, fonts and text in Playground. Download a working website for free.", "Texte und Farben im Playground bearbeiten und die Website kostenlos herunterladen.") }}</p>
          <div class="designs">
            <a v-for="kit in designs" :key="kit.name" :style="{'--accent':kit.color}"
              :href="'/ecosystem/?mode=build#playground='+kit.name.toLowerCase()"
              @pointermove="light"
              @pointerleave="clearLight">
              <div class="print">
                <img :src="'/oliver-profile/studio/templates/'+kit.name.toLowerCase()+'.jpg'" alt="" width="960" height="706">
              </div>
              <div class="caption">
                <strong>{{ kit.name }}</strong>
                <span>{{ kit.type }}</span>
                <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M3 13 13 3M4 3h9v9"/></svg>
              </div>
            </a>
          </div>
        </div>
        <template v-else>
        <div class="exhibit">
          <div class="stage" @pointerdown="grab" @pointermove="light" @pointerup="swipe"
            @pointercancel="start=undefined" @pointerleave="clearLight">
            <div class="axis" aria-hidden="true">
              <svg viewBox="0 0 400 400">
                <circle cx="200" cy="200" r="187" fill="none" stroke="currentColor" stroke-opacity=".38" stroke-width="5" stroke-dasharray=".9 8.89"/>
                <circle cx="200" cy="200" r="170" fill="none" stroke="currentColor" stroke-opacity=".21"/>
                <path d="M200 1v18m0 362v18M1 200h18m362 0h18" stroke="currentColor"/>
              </svg>
              <i v-for="i in 3" :key="i"></i>
              <img :key="slug" :src="object(slug)" alt="" draggable="false">
            </div>
          </div>
          <section aria-live="polite">
            <small>{{ projectNumber(slug) }}　/　{{ active.type }}</small>
            <h2>{{ active.title }}<b>.</b></h2>
            <p>{{ active.text }}</p>
            <div class="enter">
              <a v-if="active.href" :href="active.href">{{ active.action }} ↗</a>
              <Link :to="detail" @click="close">{{ active.href ? tr('Project details','Zum Projekt') : active.action }} →</Link>
            </div>
          </section>
        </div>
        <nav :aria-label="tr('Browse projects','Projekte durchsuchen')">
          <button type="button" :aria-label="tr('Previous','Zurück')" @click="move(-1)">←</button>
          <button v-for="(id,i) in projectIds" :key="id" class="pick" :title="items[id].title"
            :aria-label="items[id].title" :aria-pressed="index===i" @click="index=i">
            <img :src="object(id)" alt="" width="52" height="52"><span>{{ projectNumber(id) }}</span>
          </button>
          <button type="button" :aria-label="tr('Next','Weiter')" @click="move(1)">→</button>
        </nav>
        </template>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.lab-actions,.lab-gallery {font:400 13px/1.35 nbarchitekt,monospace;text-shadow:none;color:#f0fffc;pointer-events:auto}
.lab-actions,.enter,.lab-actions :is(a,button),.enter a,.top,.top span,nav,button {display:flex;align-items:center;gap:10px}
button,a {font:inherit;color:inherit;border:none;text-decoration:none;background:none;cursor:pointer;min-height:44px;touch-action:manipulation;justify-content:center}
.lab-actions {align-self:flex-start;border-radius:32px;background:#05131ae0;padding:4px;box-shadow:0 6px 26px #001c3380,inset 0 0 0 1px #daffff45;backdrop-filter:blur(16px)}
.lab-actions :is(a,button),.enter a {padding:0 17px;border-radius:27px;white-space:nowrap}
.lab-actions button,.enter a:first-child {background:#b4f7e9;color:#052123}
.lab-actions a {padding-inline:7px 13px}
.lab-actions a svg {color:#a6f1e6}
:is(button,a):focus-visible {outline:2px solid #fff;outline-offset:3px}
:is(button,a):hover {filter:brightness(1.16)}
.lab-gallery {position:fixed;inset:0;margin:auto;max-height:92dvh;width:min(1040px,94vw);max-width:94vw;border:1px solid #c1eaff38;padding:0;border-radius:28px;background:#07101c;overscroll-behavior:contain;overflow:auto}
.lab-gallery::backdrop {background:#010a12e0;backdrop-filter:blur(10px)}
.shell {padding:18px 24px 24px;isolation:isolate;background:radial-gradient(ellipse at 25% 44%,color-mix(in srgb,var(--gem) 21%,transparent),transparent 54%),linear-gradient(145deg,#0b1922,#050d16)}
.top {justify-content:space-between}
.top span {letter-spacing:.08em}
.top button,nav button {width:44px;border-radius:50%;border:1px solid #cdffff2b;background:#baf3ff07;font:24px/1 Arial}
.exhibit {display:grid;grid-template-columns:52% 48%;align-items:center;margin:10px auto 26px}
.stage {display:grid;place-items:center;perspective:900px;touch-action:pan-y;cursor:grab;user-select:none;isolation:isolate}
.stage:active {cursor:grabbing}
.axis {width:min(87%,50vh,436px);aspect-ratio:1;position:relative;transform-style:preserve-3d;pointer-events:none}
.axis svg,.axis i,.axis img {position:absolute;inset:0;width:100%;height:100%;color:var(--gem)}
.axis img {width:77%;height:77%;inset:11.5%;transform:translateZ(28px);filter:drop-shadow(0 26px 26px #0008)}
.axis i {border:1px solid color-mix(in srgb,var(--gem) 40%,transparent);border-radius:50%;transform:rotateZ(-25deg) rotateX(68deg);transform-style:preserve-3d}
.axis i:nth-of-type(2){transform:rotateZ(28deg) rotateX(67deg);opacity:.5}
.axis i:nth-of-type(3){transform:rotateZ(76deg) rotateX(61deg);opacity:.33}
.axis i:after {content:"";position:absolute;left:15%;top:12%;width:7px;height:7px;border-radius:50%;background:white;box-shadow:0 0 10px 3px var(--gem);transform:rotateX(-68deg)}
section {padding:0 6% 0 3%}
small {color:var(--gem);font-size:12px;letter-spacing:.09em}
h2 {font:400 clamp(31px,4.7vw,62px)/1 var(--font-studio);letter-spacing:-.055em;margin:19px 0;overflow-wrap:anywhere}
b {color:var(--gem)}
p {font:400 clamp(15px,1.42vw,18px)/1.56 var(--font-studio),sans-serif;max-width:39ch;color:#c1d0d7;text-transform:none}
.enter {margin-top:24px;flex-wrap:wrap;gap:8px}
.enter a:first-child {background:var(--gem)}
.enter a+a {padding:0 5px}
nav {justify-content:center;gap:clamp(5px,1vw,16px)}
nav .pick {background:linear-gradient(136deg,#d4ffff0f,#0e132055);width:clamp(68px,11vw,111px);border-radius:15px;gap:6px;padding:8px 0;position:relative}
.pick span {font:12px nbarchitekt,monospace;color:#bccbd0}
.pick[aria-pressed=true] {border-color:var(--gem);box-shadow:inset 0 0 25px color-mix(in srgb,var(--gem) 22%,transparent)}
.pick[aria-pressed=true] span {color:var(--gem)}
@media(prefers-reduced-motion:no-preference) {
 .axis {transition:transform .28s ease-out;transform:rotateX(var(--pitch,0)) rotateY(var(--yaw,0))}
 .axis svg {animation:spin 75s linear infinite}
 .axis img {animation:arrive .59s cubic-bezier(.15,.83,.3,1)}
 .pick {transition:transform .3s ease}
 .pick:hover {transform:translateY(-5px)}
 @keyframes spin {to{transform:rotate(360deg)}}
 @keyframes arrive {from {opacity:0;transform:translateZ(-170px) rotateY(-49deg) rotate(-15deg)}}
}
@media(max-width:720px) {
 .lab-actions {font-size:11px;gap:3px;align-self:center}
 .lab-actions :is(a,button) {padding:0 11px;gap:6px;min-height:40px}
 .shell {padding:9px 10px 17px}
 .top {padding-left:6px}
 .exhibit {display:flex;flex-direction:column;margin:0 auto 15px;gap:12px}
 .stage {width:100%}
 .axis {width:min(65vw,31dvh,306px)}
 section {padding:0 8px;text-align:center}
 h2 {font-size:clamp(28px,7vw,42px);margin:7px 0}
 p {font-size:14px;min-height:4.5em;margin:auto;line-height:1.45}
 .enter {margin-top:12px;justify-content:center;font-size:12px}
 .enter a:first-child {padding-inline:12px}
 nav {gap:4px}
 nav button,nav .pick {width:min(11.9vw,54px);min-height:42px;padding:1px;border-radius:13px;font-size:20px;flex-shrink:1}
 .pick img {width:100%;height:auto}
 .pick span {display:none}
}
@media(max-height:545px) and (orientation:landscape) {
 .shell {padding:6px 14px 12px}
 .exhibit {display:grid;grid-template-columns:40% 60%;margin:0 auto 8px}
 .axis {width:min(50vh,32vw)}
 section {text-align:left;padding:0}
 h2 {font-size:27px;margin:6px 0}
 p {font-size:14px;min-height:0}
 .enter {justify-content:start;margin-top:8px}
 nav .pick {padding:0}
 .pick img {width:40px;height:40px}
}
.top .gallery-mode {display:flex;gap:3px;padding:3px;background:#020c1399;border:1px solid #d5fff825;border-radius:28px}
.gallery-mode button {font:400 12px/1.2 var(--font-studio);border-radius:24px;width:auto;min-height:36px;padding:0 16px;border:0;background:transparent;color:#bfd0d2}
.gallery-mode button[aria-pressed=true] {background:var(--gem);color:#082122}
.top {display:grid;grid-template-columns:1fr auto 1fr}
.top>button {justify-self:end}
.templates {padding:clamp(20px,4vh,52px) 2% 16px;text-align:center}
.templates h2 {margin:12px 0;font-size:clamp(30px,4vw,48px)}
.templates p {margin:auto;max-width:65ch;font-size:14px}
.designs {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,1.8vw,22px);margin:clamp(21px,4vh,44px) 0 0;perspective:1150px}
.designs a {display:block;border-radius:20px;position:relative;text-align:left;
  background:linear-gradient(125deg,color-mix(in srgb,var(--accent) 12%,#08171f),#071019);
  box-shadow:inset 0 1px #fff1,0 16px 27px #01081260;border:1px solid #c7ffff22;padding:9px}
.designs a:is(:hover,:focus-visible) {filter:none;border-color:var(--accent);z-index:1}
.print {border-radius:13px;overflow:hidden}
.print img {width:100%;height:auto;display:block}
.caption {padding:16px 8px 9px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:5px}
.caption strong {font:400 24px/1.05 var(--font-studio);letter-spacing:-.05em}
.caption span {grid-row:2;color:#bfd0d5;font-size:12px}
.caption svg {color:var(--accent);grid-column:2;grid-row:1/3}
@media(prefers-reduced-motion:no-preference) and (hover:hover) {
 .designs a {transform-style:preserve-3d;transition:transform .28s ease-out,border-color .2s}
 .designs a:hover {transform:translateY(-7px) rotateX(calc(var(--pitch,0deg)*.45)) rotateY(calc(var(--yaw,0deg)*.45))}
 .print {transform:translateZ(9px)}
 .caption {transform:translateZ(16px)}
}
@media(max-width:720px) {
 .top {grid-template-columns:1fr auto;row-gap:7px}
 .top .gallery-mode {grid-column:1/-1;grid-row:2;width:fit-content;justify-self:center}
 .gallery-mode button {min-height:35px}
 .templates {padding:18px 0 0}
 .templates h2 {font-size:clamp(20px,6.6vw,32px);margin:6px 0}
 .templates p {min-height:0;font-size:12px;padding:0 8px}
 .designs {grid-template-columns:1fr;margin-top:18px;gap:10px}
 .designs a {display:grid;grid-template-columns:min(44%,204px) 1fr;align-items:center;padding:6px;border-radius:15px}
 .caption {padding:10px 5px 10px 12px}
 .caption strong {font-size:20px}
 .caption span {font-size:11px}
 .caption svg {width:16px}
}
</style>
