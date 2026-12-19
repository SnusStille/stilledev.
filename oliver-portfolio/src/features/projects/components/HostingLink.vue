<script setup lang="ts">
import {ref,computed} from "vue";
import {locale} from "../../../i18n/store";
const german=computed(()=>locale.value==="de");
const selected=ref(0);
const routes=[
 {name:["Web","Web"],url:"webbhotell.php",text:["We build your site. HostHuset can provide web hosting, a domain and email.","Wir entwickeln die Website. HostHuset bietet Hosting, Domains und E-Mail."]},
 {name:["Apps & bots","Apps & Bots"],url:"vps.php",text:["We build the service and its integrations. A virtual server can run it around the clock.","Wir entwickeln den Dienst und seine Schnittstellen. Ein virtueller Server kann ihn rund um die Uhr betreiben."]},
 {name:["Games","Spiele"],url:"spelservrar.php",text:["We develop game logic, scripts and tools. Check game compatibility with HostHuset before choosing a server.","Wir programmieren Spiellogik, Skripte und Tools. Prüfe die Kompatibilität mit HostHuset vor der Serverwahl."]},
];
const lang=computed(()=>german.value?1:0);
</script>
<template>
  <section class="relay" aria-label="Stilledev × HostHuset">
    <div class="art">
      <img width="650" height="226" decoding="async" loading="lazy" :src="'/oliver-profile/studio/relay.svg'" alt="" />
      <div><span>Stilledev</span><span>HostHuset</span></div>
      <div class="legend"><span>{{german ? "Entwicklung":"Development"}}</span><span>{{german ? "Infrastruktur":"Infrastructure"}}</span></div>
    </div>
    <div class="copy">
      <small>Stilledev × HostHuset</small>
      <h2>{{german ? "Vom Code zum Betrieb." : "Where your project runs."}}</h2>
      <div class="routes">
        <button v-for="(r,i) in routes" :key="r.url" type="button" :aria-pressed="selected===i" @click="selected=i">{{r.name[lang]}}</button>
      </div>
      <p aria-live="polite">{{routes[selected]?.text[lang]}}</p>
      <a :href="'https://hosthuset.se/'+routes[selected]?.url" target="_blank" rel="noopener noreferrer sponsored">{{german?"Bei HostHuset ansehen":"Explore HostHuset"}} ↗</a>
      <p class="terms">{{german?"Freie Anbieterwahl. HostHuset rechnet separat ab. Wir können eine Provision erhalten.":"Hosting is optional and billed separately by HostHuset. We may earn a referral commission."}}</p>
    </div>
  </section>
</template>
<style scoped>
.relay{margin:0 auto 5vw;max-width:84vw;width:100%;border-block:1px solid #9ed4dc35;display:grid;grid-template-columns:1.18fr 1fr;gap:7vw;padding:clamp(34px,6vw,104px) 0;color:#e5f7f5;font:400 16px/1.5 var(--font-studio);align-items:center}
.art img{width:100%;height:auto}.art div{display:grid;grid-template-columns:36% 36%;justify-content:space-between;text-align:center;font-size:clamp(17px,2vw,33px);letter-spacing:-.05em}
small,.art .legend{font:12px/1.6 var(--mono);letter-spacing:.09em;text-transform:uppercase;color:#92dace}
h2{font-size:clamp(32px,3.8vw,72px);line-height:1;letter-spacing:-.06em;margin:16px 0 26px;text-wrap:balance}
.routes{display:flex;flex-wrap:wrap;gap:6px}
button{color:inherit;font:inherit;font-size:14px;cursor:pointer;background:transparent;padding:10px 15px;border:1px solid #a9d8e23d;border-radius:4rem}
button[aria-pressed=true]{color:#10262d;background:#b3eddd}
p{margin:18px 0;max-width:50ch;color:#b2c7ca;min-height:4.5em}
a{color:#a7efdf;border-bottom:1px solid;padding-bottom:4px}.terms{font-size:13px;margin:17px 0 0;min-height:0}
@media(max-width:850px){.relay{grid-template-columns:1fr;gap:38px;max-width:88vw}.art .legend{font-size:9px}.art img{max-height:174px}.routes button{font-size:13px;padding:10px 12px}}
</style>
