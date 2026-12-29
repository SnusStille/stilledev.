// Exercise the actual startup module with resources both already loaded and delayed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from '../oliver-portfolio/node_modules/typescript/lib/typescript.js';
const source = readFileSync('oliver-portfolio/src/three/index.ts', 'utf8');
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
function harness(ready, missingGPU = false) {
  const listeners = new Set();
  const calls = [];
  const resources = {isReady: ready, on: (_, fn) => listeners.add(fn), off: (_, fn) => listeners.delete(fn), fire() {this.isReady = true; for (const fn of [...listeners]) fn();}};
  const component = name => ({init: () => calls.push(`${name}:init`), destroy: () => calls.push(`${name}:destroy`)});
  const modules = {
    './core/camera': {camera: component('camera')}, './core/renderer': {renderer: component('renderer')},
    './objects': {objects: component('objects')}, './core/renderTarget': {renderTarget: component('target')},
    './utils/sizes': {threeSizes: component('sizes')}, '../utils/resources': {resources}, './utils/raycast': {raycast: component('raycast')},
  };
  modules["../composables/usePreloader"] = { fallback: () => calls.push("fallback") };
  if (missingGPU) modules["./core/renderer"].renderer.init = () => { throw Error("No GL context"); };
  const exports = {};
  vm.runInNewContext(js, {exports, console:{error(){}}, require: name => {assert(modules[name], name); return modules[name];}});
  return {three: exports.three, calls, resources, listeners};
}
{
  const h = harness(true); h.three.init({});
  assert.equal(h.calls.filter(x => x.endsWith(':init')).length, 6, 'already-loaded resources start the scene');
  h.three.init({}); assert.equal(h.calls.length, 6, 'duplicate init does not duplicate work');
  h.three.destroy(); assert.equal(h.calls.filter(x => x.endsWith(':destroy')).length, 6);
}
{
  const h = harness(false); h.three.init({}); assert.equal(h.calls.length, 0);
  h.three.destroy(); h.resources.fire();
  assert.equal(h.calls.length, 0, 'a late ready event cannot revive an unmounted scene');
  assert.equal(h.listeners.size, 0);
}
{
  const h = harness(false); h.three.init({}); h.resources.fire(); h.resources.fire();
  assert.equal(h.calls.filter(x => x.endsWith(':init')).length, 6, 'ready initializes exactly once');
}
{
  const h = harness(false, true); h.three.init({}); h.resources.fire(); h.resources.fire();
  assert.equal(h.calls.filter(x => x==="fallback").length, 1, "failed WebGL switches to HTML once");
  assert(!h.calls.includes("objects:init"));
}
console.log('Labs 3D startup and teardown lifecycle passed.');

// Exercise Vue's entry points against the actual shared dial. Mocking the
// loader here missed the broken begin/park calls on both Labs entry routes.
const preloader = ts.transpileModule(readFileSync('oliver-portfolio/src/composables/usePreloader.ts', 'utf8'),
  {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
function openLabs(id = null) {
  const events = {}, timers = new Map(), redirects = [], exports = {};
  const classes = new Set(['is-loading']);
  const dial = {
    classList: new Set(), querySelector: () => ({style:{}, setAttribute(){}}),
    setAttribute(key, value) { this[key] = value; }, remove() { this.removed = true; },
  };
  const path = '/oliver-stille';
  const location = {pathname: id ? path + '/project/' + id : path, replace: url => redirects.push(url)};
  const document = {getElementById: () => dial, body: {hasAttribute: () => true,
    classList: {add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name)}}};
  const vue = {ref: value => ({value}), onMounted: fn => fn(), watch: (_, fn) => {events.route = fn;}};
  const on = (event, fn) => { events[event] = fn; };
  const resources = {on, once:on, startLoading() { this.started = true; }};
  const scope = {
    exports, document, location, window: {addEventListener:on}, matchMedia: () => ({matches:true}),
    setTimeout(fn, delay) { if (!delay) fn(); else timers.set(fn, delay); return fn; },
    clearTimeout: fn => timers.delete(fn), require: name => name === 'vue' ? vue : {resources}
  };
  vm.runInNewContext(readFileSync('assets/js/stilledev-loader.js', 'utf8'), scope);
  vm.runInNewContext(preloader, scope);
  exports.usePreloader({value:id});
  return {dial, events, resources, redirects, timers, classes, location, loader:scope.window.StilledevLoader};
}
{
  const h = openLabs();
  assert(h.resources.started);
  h.events.progress(.8); h.events.progress(.2);
  assert.equal(h.dial['aria-valuenow'], 80);
  h.events.progress(1); h.events.ready();
  assert.equal(h.dial['aria-valuenow'], 99, 'wait for renderer');
  h.loader.finish();
  assert(h.loader.done && h.dial.removed && !h.classes.has('is-loading'));
  assert.equal(h.timers.size, 0);
}
{
  const h = openLabs('budai');
  assert(h.dial.hidden && !h.resources.started && !h.classes.has('is-loading'));
  assert.equal(h.timers.size, 0);
  h.location.pathname = '/oliver-stille';
  h.events.route(null);
  assert(!h.dial.hidden && h.resources.started);
  h.events.failed();
  assert.deepEqual(h.redirects, ['/oliver-stille/basic']);
}
console.log('Labs loader, first frame, direct links and HTML fallback passed.');
