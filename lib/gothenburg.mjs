// Fixed forecast point. No visitor location or identifiers go to SMHI.
// SNOW1g gives cloud cover in oktas and the frozen fraction in percent.
const source = "https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1/geotype/point/lon/11.97/lat/57.71/data.json";
const limit = (x, max) => Math.min(max, Math.max(0, x));
export function forecast(series, now) {
    if (!Array.isArray(series)) return null;
    const next = series.find(row => Date.parse(row?.time) >= now);
    if (!next?.data || Date.parse(next.time) - now > 90 * 60000) return null;
    const d = next.data;
    const {air_temperature:temp, cloud_area_fraction:cover, wind_speed:wind, precipitation_amount_mean:precip} = d;
    if (![temp, cover, wind, precip].every(Number.isFinite) || Math.abs(temp) > 65) return null;
    return {
        time: next.time, temp, clouds:limit(cover,8)/8, wind:limit(wind,40),
        precip:limit(precip,50), snow:limit(Number.isFinite(d.precipitation_frozen_part) && d.precipitation_frozen_part >= 0 ? d.precipitation_frozen_part : (temp <= 0 ? 100 : 0),100)/100
    };
}
let cached, pending;
async function load() {
    try {
        const response = await fetch(source, {signal:AbortSignal.timeout(3500)});
        if (!response.ok) return null;
        const data = await response.json();
        return forecast(data.timeSeries,Date.now());
    } catch { return null; }
}
export async function weather() {
    if (!cached || cached.until < Date.now()) {
        pending ??= load().then(value => {
            cached = {value,until:Date.now()+(value ? 600000 : 60000)};
            pending = null;
        });
        await pending;
    }
    return Response.json(cached.value, {headers:{
        "Cache-Control":"public, max-age=60",
        "Vercel-CDN-Cache-Control":cached.value ? "public, max-age=600" : "public, max-age=60"
    }});
}
