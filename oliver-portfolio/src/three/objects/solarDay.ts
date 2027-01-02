import { sunPosition } from "./climate";

const zone = "Europe/Stockholm";
const local = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit",
});
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
});
export const clockTime = (time: number) => local.format(time);

// Midnight in Gothenburg is always 1 or 2 hours before UTC midnight.
// Resolve both ends independently so spring and autumn transitions use
// exactly the same instants as the animated desk clock.
function midnight(utc: number) {
  const hour = Number(clockTime(utc - 3600000).slice(0, 2));
  return utc - (1 + hour) * 3600000;
}
export function solarDay(now: number) {
  const date = calendar.format(now);
  const utc = Date.parse(date + "T00:00:00Z");
  const start = midnight(utc);
  const end = midnight(utc + 86400000);
  const minutes = (end - start) / 60000;
  const timeAt = (minute: number) => start + Math.min(minutes - 1, Math.max(0, minute)) * 60000;
  const height = (minute: number) => sunPosition(new Date(timeAt(minute)))[0];
  const points = Array.from({ length: 97 }, (_, i) => {
    const minute = Math.round(minutes * i / 96);
    return { minute, altitude: height(minute) };
  });
  const dawn = points.findIndex(p => p.altitude >= 0);
  const dusk = points.findIndex((p, i) => i > dawn && p.altitude < 0);
  const crossing = (index: number) => {
    let lo = points[index - 1]!.minute;
    let hi = points[index]!.minute;
    const rising = index === dawn;
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2);
      if ((height(m) >= 0) === rising) hi = m;
      else lo = m;
    }
    return hi;
  };
  return { start, end, minutes, points, timeAt, height, dawn: crossing(dawn), dusk: crossing(dusk) };
}
