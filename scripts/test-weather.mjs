import assert from "node:assert/strict";
import config from "../api/config.mjs";
import {forecast} from "../lib/gothenburg.mjs";

const now = Date.now();
const at = offset => new Date(now + offset * 60000).toISOString();
const data = {air_temperature:-2, cloud_area_fraction:6, wind_speed:3, precipitation_amount_mean:1.2, precipitation_frozen_part:80};
const timeSeries = [{time:at(-1),data:{}}, {time:at(55),data}];
const expected = {time:at(55),temp:-2,clouds:.75,wind:3,precip:1.2,snow:.8};
assert.deepEqual(forecast(timeSeries,now),expected);
for (const series of [null, [], [{time:at(91),data}], [{time:at(30)}], [{time:at(30),data:{...data,wind_speed:null}}]]) {
    assert.equal(forecast(series,now), null);
}
let calls = 0;
const original = globalThis.fetch;
try {
    globalThis.fetch = async (url,options) => {
        calls++;
        assert.match(url,/^https:\/\/opendata-download-metfcst\.smhi\.se\/.*\/lon\/11\.97\/lat\/57\.71\/data.json$/);
        assert.equal(options.headers,undefined);
        return Response.json({timeSeries});
    };
    const get = () => config(new Request("https://stilledev.se/api/config?weather=got", {headers: {Cookie:"private=test"}}));
    const responses = await Promise.all([get(),get()]);
    responses.push(await get());
    for (const response of responses) assert.deepEqual(await response.json(),expected);
    assert.equal(calls,1);
} finally { globalThis.fetch = original; }
console.log("Gothenburg forecast, fallback, fixed location and cache passed.");
