import { ref } from "vue";
import { Vector4 } from "three";
import { sky, sunPosition } from "./climate";
import { sceneWeights } from "../../animations/scenes";

// The real sun keeps updating behind the twelve-second exposure. Neither
// the system clock nor the forecast is ever altered by the preview.
export const exposure = new Vector4();
export const sampleTime = ref("");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const local=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Stockholm",hourCycle:"h23",hour:"2-digit",minute:"2-digit"});
let start:number|null=null;
let lastSecond=-1;
const target=new Vector4();
export function toggleDay() {
  if(start!==null){ endDay();return; }
  start=performance.now();
  lastSecond=-1;
  updateDay();
}
export function endDay(){
  start=null;
  sampleTime.value="";
  exposure.copy(sky);
}
export function updateDay(){
  if (start===null) { exposure.copy(sky);return; }
  const elapsed=(performance.now()-start)/1000;
  if (elapsed>=12 || sceneWeights.hero<.5) { endDay();return; }
  // With reduced motion the same control provides one static view 12h ahead.
  const fraction=reduced.matches ? .5 : elapsed/12;
  const preview=new Date(Date.now()+fraction*86400000);
  const [height,azimuth]=sunPosition(preview);
  target.set(height,azimuth,0,0);
  exposure.copy(target);
  const step=Math.floor(elapsed*8);
  if(step!==lastSecond){
    sampleTime.value=local.format(preview);
    lastSecond=step;
  }
}
