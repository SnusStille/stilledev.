// Exercise the shipped controls with deterministic clocks and no WebGL context.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";

let time = 0;
const motion = { matches: false, addEventListener() {} };
const env = { matchMedia: () => motion, performance: { now: () => time } };
const label = {}, control = {
    querySelector: () => label, addEventListener() {}, setAttribute() {},
};
const root = { dataset: {} };
const window = {};
let frame;
runInNewContext(readFileSync("dist/assets/js/stilledev-sky.js", "utf8"), {
    ...env, window, location: { search: "?sky=eclipse" }, URLSearchParams,
    document: { documentElement: root, querySelector: () => control },
    requestAnimationFrame: cb => { frame = cb; }, cancelAnimationFrame: () => { frame = null; },
});
const sky = window.StilledevSky;
assert.equal(root.dataset.sky, "eclipse");
assert.equal(sky.eclipse, 1);
sky.next();
frame(time = 675);
assert.deepEqual([sky.eclipse, sky.glacier], [.5, .5]);
sky.next(); // Interrupt the first transition without jumping back to its start.
assert.deepEqual([sky.eclipse, sky.glacier], [.5, .5]);
frame(time = 2025);
assert.deepEqual([sky.eclipse, sky.glacier, sky.pulse, label.textContent], [0, 0, 0, "Fjord"]);
motion.matches = true;
sky.select(2);
assert.equal(frame, null);
assert.equal(sky.glacier, 1);
motion.matches = false;

// Use the Labs build's own TypeScript and dependencies. Only substitute the
// scene weight and browser timing, so the real solar maths drives the tests.
const labs = createRequire(new URL("../oliver-portfolio/package.json", import.meta.url));
const ts = labs("typescript");
const sceneWeights = { hero: 1 };
const imports = { three: labs("three"), vue: labs("vue"), "../../animations/scenes": { sceneWeights } };
function load(name) {
    const source = readFileSync("oliver-portfolio/src/three/objects/" + name + ".ts", "utf8");
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const exports = {};
    runInNewContext(outputText, { ...env, exports, require: key => imports[key] });
    imports["./" + name] = exports;
    return exports;
}
const climate = load("climate");
const { solarDay, clockTime } = load("solarDay");
const light = load("daylight");
climate.sky.set(.3, .1, 0, 0);
for (const [date, minutes] of [["01-15", 1440], ["03-28", 1380], ["06-21", 1440], ["10-31", 1500]]) {
    const day = solarDay(Date.parse("2027-" + date + "T12:00Z"));
    assert.equal(day.minutes, minutes);
    assert.equal(clockTime(day.start), "00:00");
    assert.equal(clockTime(day.end - 1), "23:59");
    assert(day.height(day.dawn - 1) < 0 && day.height(day.dawn) >= 0);
    assert(day.height(day.dusk - 1) >= 0 && day.height(day.dusk) < 0);
    light.playDay(day.timeAt(minutes - 1));
    time += 6000;
    light.updateDay();
    assert.equal(light.sampleInstant.value, day.timeAt(minutes / 2 - 1));
    light.previewTime(light.sampleInstant.value);
    time += 500;
    light.updateDay();
    assert.equal(light.playing.value, false);
    assert.equal(light.sampleInstant.value, day.timeAt(minutes / 2 - 1));
    light.playDay(light.sampleInstant.value);
    assert.equal(light.sampleInstant.value, day.timeAt(minutes / 2 - 1));
    time += 12000;
    light.updateDay();
    assert.equal(light.sampleInstant.value, null);
    assert(light.exposure.equals(climate.sky));
}
motion.matches = true;
light.toggleDay();
assert.equal(light.playing.value, false);
assert.notEqual(light.sampleInstant.value, null);
sceneWeights.hero = 0;
light.updateDay();
assert.equal(light.sampleInstant.value, null);
assert(light.exposure.equals(climate.sky));
console.log("Studio light passed · sky transitions, reduced motion, Gothenburg clock, DST, playback and reset.");
