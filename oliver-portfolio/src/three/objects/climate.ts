import { Vector4 } from "three";
import { ref } from "vue";

// Approximate solar elevation and hour angle at the studio, from UTC. This
// remains local to Gothenburg even when the viewer is abroad or offline.
export function sunPosition(date:Date) {
  const rad = Math.PI / 180;
  const day = (date.valueOf() - Date.UTC(date.getUTCFullYear(),0,1)) / 86400000;
  const b = (day - 80) * 2 * Math.PI / 365.24;
  const eq = 9.87 * Math.sin(2*b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const dec = 23.44 * rad * Math.sin(b);
  const lat = 57.71 * rad;
  const angle = ((day % 1) * 360 + 11.97 + eq / 4 - 180) * rad;
  const height = Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos(angle);
  return [height,Math.sin(angle)] as const;
}

export const sky = new Vector4();
export const air = new Vector4();
export const temperature = ref<string | null>(null);
let timer = 0, refresh = 0, validUntil = 0;
let request:AbortController | null = null;
const update = () => {
  if (document.hidden) return;
  const now = new Date();
  const [height, azimuth] = sunPosition(now);
  sky.set(height,azimuth,0,0);
  if (Date.now() > validUntil) {
    temperature.value = null;
    air.set(.15,0,0,.15);
  }
  if (Date.now() < refresh) return;
  refresh = Date.now() + 10 * 60000;
  const controller = new AbortController();
  request = controller;
  fetch("/api/config?weather=got",{signal:controller.signal,credentials:"omit"})
    .then(r => r.ok ? r.json() : null).then(d => {
      if (!d || controller.signal.aborted || ![d.temp,d.clouds,d.precip,d.snow,d.wind,Date.parse(d.time)].every(Number.isFinite)) return;
      validUntil = Date.parse(d.time) + 600000;
      if (validUntil < Date.now()) return;
      air.set(d.clouds, Math.min(1,Math.sqrt(d.precip/2)), d.snow, d.wind/10);
      temperature.value = Math.round(d.temp) + "°C";
    }).catch(() => { /* Keep the solar cycle when the forecast is unavailable. */ });
};
export const climate = {
  init() {
    refresh = 0;
    update();
    timer = window.setInterval(update,60000);
    document.addEventListener("visibilitychange",update);
  },
  destroy() {
    request?.abort();
    clearInterval(timer);
    document.removeEventListener("visibilitychange",update);
  }
};
