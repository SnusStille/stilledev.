<script setup lang="ts">
import { computed, ref } from "vue";
import { locale } from "../../../i18n/store";

const german = computed(() => locale.value === "de");
const directions = [
  { id: "folio", name: "Editorial", title: "Forma", sub: "Objects in light", caption: "01   /   Ceramic studies", de: "Ein ruhiger Auftritt mit Serifenschrift, warmem Papier und großzügigem Bildraum.", en: "Warm paper, fine serif type and room for photography. For portfolios and independent studios." },
  { id: "signal", name: "Immersive", title: "Tidal", sub: "An ocean of sound", caption: "02   /   Sound archive", de: "Dunkles Glas, Leuchten und Bewegung. Für Marken, deren Geschichte man erleben soll.", en: "Dark glass, luminous detail and motion. For a brand with a story to explore." },
  { id: "graphic", name: "Graphic", title: "Offset", sub: "Move outside", caption: "03   /   Collection", de: "Kräftige Farben und ein klares Raster für Produkte und neue Kollektionen.", en: "Bold colour, a tight grid and a direct path to products. For collections and new releases." },
] as const;
const selected = ref(0);
const mobile = ref(false);
const choice = computed(() => directions[selected.value]!);
const board = ref<HTMLElement>();
function tilt(event: PointerEvent) {
  if (!board.value || event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = board.value.getBoundingClientRect();
  board.value.style.setProperty("--rx", (0.5-(event.clientY-box.top)/box.height)*14+"deg");
  board.value.style.setProperty("--ry", ((event.clientX-box.left)/box.width-.5)*18+"deg");
}
function rest() {
  board.value?.style.removeProperty("--rx");
  board.value?.style.removeProperty("--ry");
}
</script>

<template>
  <section class="directions" aria-labelledby="direction-title">
    <div class="copy">
      <small>02　/　{{ german ? 'Stil wählen' : 'Art direction' }}</small>
      <h2 id="direction-title">{{ german ? "Dein Stil" : "Find your look" }}<span>.</span></h2>
      <div class="options">
        <button v-for="(sample,i) in directions" :key="sample.id" :aria-pressed="selected === i" @click="selected=i">
          <i :class="sample.id"></i>{{ sample.name }}
        </button>
      </div>
      <p aria-live="polite">{{ german ? choice.de : choice.en }}</p>
      <a :href="'/oliver-profile/studio/brief.html#style='+choice.id">{{ german ? "Mit diesem Stil starten" : "Use this style with BudAI" }}
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><path d="M2 14L14 2M3 2H14V13"/></svg>
      </a>
    </div>
    <div class="display">
      <div class="bench" ref="board" @pointermove="tilt" @pointerleave="rest">
        <div class="window" :class="[choice.id, {phone: mobile}]" aria-hidden="true">
          <div class="bar"><span></span><i></i><b></b></div>
          <div class="page" :key="choice.id">
            <div class="object">
              <i v-for="n in 35" :key="n" :style="{ '--n': n }"></i>
            </div>
            <div class="mast">{{ choice.caption }}<i></i></div>
            <strong>{{ choice.title }}<sup>✳</sup></strong>
            <div class="mini">{{ choice.sub }}<span>01 — 03</span></div>
          </div>
        </div>
      </div>
      <div class="device">
        <button :aria-pressed="!mobile" @click="mobile=false">Desktop</button>
        <button :aria-pressed="mobile" @click="mobile=true">Mobile</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.directions{box-sizing:border-box;display:grid;grid-template-columns:46% 54%;align-items:center;width:100%;padding:5vw 8vw 7vw;color:#e3eff1;background:radial-gradient(ellipse at 75% 47%,#223b42,transparent 54%),#080f14}
.copy{display:grid;align-content:center;justify-items:start;gap:22px}
small,.options,.device,.copy a{font:400 12px/1.45 Architekt,monospace;text-transform:uppercase;letter-spacing:.065em}
small,h2 span{color:#a7e6df}
h2{font:900 clamp(40px,5vw,110px)/.98 Urbanist,sans-serif;letter-spacing:-.04em}
.options,.device{display:flex;flex-wrap:wrap;gap:20px}
button{color:#9cb0b4;display:inline-flex;align-items:center;gap:9px;min-height:44px;background:none;border:0;border-bottom:1px solid transparent;padding:0;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit}
button:hover,button[aria-pressed=true]{color:white;border-color:#94d8d1}
.options i{width:11px;height:11px;border-radius:50%;background:var(--paper);box-shadow:inset 0 0 0 1px #fff3}
.options .signal{background:#58b9f4}
.copy p{color:#c6d6d9;font:17px/1.55 Urbanist,sans-serif;max-width:min(36ch,90%);min-height:4.7em}
.copy a{display:flex;align-items:center;gap:18px;color:#c0f6ea;text-decoration:none;padding:12px 0;border-bottom:1px solid #c0f6ea69}
.copy a:hover{color:white}
.display{min-width:0}
.device{justify-content:center;margin-top:12px}
.bench{width:100%;aspect-ratio:1.45;display:grid;place-items:center;perspective:1050px}
.window{width:95%;aspect-ratio:1.58;transform:rotateX(var(--rx,5deg)) rotateY(var(--ry,-8deg));border:1px solid #c2effa85;background:#0f1c25;overflow:hidden;border-radius:14px;box-shadow:-5px 6px 0 #465865,-10px 24px 48px #020508a6;position:relative;container-type:inline-size}
.phone{width:34%;aspect-ratio:.52;transform:rotateX(var(--rx,1deg)) rotateY(var(--ry,9deg));border-radius:24px;box-shadow:0 0 0 4px #0f1721,0 0 0 5px #6f868f,0 18px 34px #050d15}
.bar,.mast,.mini{display:flex;align-items:center;justify-content:space-between}
.bar{height:8%;background:linear-gradient(110deg,#374550,#0c161b);padding:0 4%}
.bar span{width:1cqw;height:1cqw;background:#bcd3de;border-radius:50%;box-shadow:2cqw 0 #869fae,4cqw 0 #6e8994}
.bar i{width:24%;height:35%;background:#0004;border-radius:20px}
.bar b{width:4%}
.phone .bar{position:absolute;background:#111;width:31%;height:4%;z-index:1;left:34.5%;top:3%;border-radius:32px}
.phone .bar *{display:none}
.folio{--paper:#ece4d3;--ink:#46322d}
.signal{--paper:#070e29;--ink:#dafdf7}
.graphic{--paper:#fe683e;--ink:#1d120e}
.page{height:92%;background:var(--paper);color:var(--ink);isolation:isolate;overflow:hidden;padding:5%;display:flex;flex-direction:column;justify-content:space-between;position:relative}
.page::after{content:"";position:absolute;inset:0;background:url('/oliver-profile/studio/grain.svg');opacity:.23;pointer-events:none}
.phone .page{height:100%;padding:20% 8% 10%}
.mast,.mini{font:400 2.1cqw/1 Architekt,monospace;letter-spacing:.04em}
.mast i{width:5%;border-block:1px solid;height:1.3cqw}
.mini{border-top:1px solid;padding-top:3%}
strong{font:italic 400 19cqw/1 Georgia,serif;letter-spacing:-.09em}
sup{font:400 .16em Arial;vertical-align:top;display:inline-block;margin:.9em 0 0 .45em}
.signal strong{font:900 19cqw/.95 Urbanist,sans-serif;letter-spacing:-.065em}
.graphic strong{font:900 14cqw/.93 Arial,sans-serif;text-transform:uppercase;letter-spacing:-.096em}
.object{position:absolute;inset:0;z-index:-1;perspective:900px;transform-style:preserve-3d}
.object i{display:block;position:absolute;left:71%;top:47%;width:40%;aspect-ratio:1;border-radius:50%;background:linear-gradient(125deg,#563e32,#fffcdf 32%,#8c624c 68%,#291e1a);box-shadow:0 1px 3px #44281b4d;transform:translate(-50%,calc(-85% + var(--n)*2%)) rotateX(68deg) scale(calc(.78 + .22 * sin(var(--n)*.21rad)))}
.signal .object i{background:none;border:1px solid #a6ffed88;box-shadow:0 0 10px #50d7ff70,inset 0 0 10px #50d7ff5e;transform:translate(-50%,-50%) rotate(calc(var(--n)*5deg)) rotateY(62deg) translateZ(8cqw)}
.graphic .object i{border-radius:6%;background:linear-gradient(35deg,#261318,#8c1813 24%,#ffb25d 72%,#ee291a);transform:translate(-50%,-50%) rotate(calc(var(--n)*6deg)) translateX(10cqw) scale(calc(1 - var(--n)*.024))}
.phone .object i{left:50%;top:40%;width:82%}
.phone strong{margin-top:80%;font-size:26cqw}
.phone.graphic strong{font-size:19cqw}
.phone .object{transform:scale(.88)}
.phone .mini{margin-top:3%}
.phone .mast,.phone .mini{font-size:4cqw}
.phone .mini span{display:none}
@media(prefers-reduced-motion:no-preference){
 .window{transition:width .5s,aspect-ratio .5s,transform .52s cubic-bezier(.15,.55,.3,1)}
 .page{animation:expose .45s ease-out}
 @keyframes expose{from{opacity:.3;translate:0 4%}}
}
@media(max-width:850px){
 .directions{grid-template-columns:100%;gap:24px;padding:24px 6vw 44px}
 .copy{gap:14px}
 .options{gap:14px;font-size:11px}
 .copy p{min-height:3em;max-width:none}
 .bench{aspect-ratio:1.32}
 .phone{width:37%}
}
</style>
