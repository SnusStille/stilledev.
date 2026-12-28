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
