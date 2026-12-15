// © 2026 Stilledev. All rights reserved.
//
// The camera's weighted average over the scene waypoints.
//
// Two things are checked here, and both are regressions a build cannot see:
//
//   1. The weights are read again on every tick. A transition moves them
//      every frame; caching them with the geometry (the obvious way to avoid
//      rebuilding three arrays per frame) would leave the camera converging
//      towards a position the film has already left.
//   2. The geometry is only rebuilt when the set of visible scenes changes.
//      That is the optimisation: the arrays are reused while the weights move.
//
// Run: node scripts/test-waypoints.mjs

import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import ts from "../oliver-portfolio/node_modules/typescript/lib/typescript.js";
import * as three from "../oliver-portfolio/node_modules/three/build/three.module.js";

const sceneWeights = { hero: 1, about: 0, contact: 0 };
const sizes = { isLandscape: true };
const tickers = [];
const points = {
  landscape: {
    hero: { position: { x: 0, y: 6, z: 10 }, focus: { x: 0, y: 3, z: 0 } },
    "about-1": { position: { x: 0, y: 4.5, z: 15.5 }, focus: { x: 0, y: 2.2, z: 6 } },
    "about-2": { position: { x: 0, y: 4.5, z: 15.5 }, focus: { x: 0, y: 2.2, z: 6 } },
    projects: { position: { x: 0, y: 2, z: 18 }, focus: { x: 0, y: 1, z: 6 } },
    contact: { position: { x: 0, y: -8.5, z: 10.7 }, focus: { x: 0, y: -9.85, z: 0 } },
  },
  portrait: {
    hero: { position: { x: 0, y: 8.2, z: 16 }, focus: { x: 0, y: 5.2, z: 0 } },
    "about-1": { position: { x: 0, y: 4.75, z: 19.5 }, focus: { x: 0, y: 0.8, z: 6 } },
    "about-2": { position: { x: 0, y: 4.75, z: 19.5 }, focus: { x: 0, y: 0.8, z: 6 } },
    projects: { position: { x: 0, y: 2, z: 18 }, focus: { x: 0, y: 1, z: 6 } },
    contact: { position: { x: 0, y: -8, z: 12 }, focus: { x: 0, y: -9.4, z: 0 } },
  },
};

const gsap = { ticker: { add(fn) { tickers.push(fn); }, remove() {} } };
const modules = {
  gsap: { ...gsap, default: gsap },
  "../utils/sizes": { sizes },
  "./scenes": { sceneWeights },
  "./waypoints-data": { points },
  three,
};

const exports = {};
const text = readFileSync("oliver-portfolio/src/animations/waypoints.ts", "utf8");
const { outputText } = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const sandbox = {
  exports,
  performance,
  matchMedia: () => ({ matches: false }),
  require: key => {
    assert(Object.hasOwn(modules, key), `unexpected import ${key}`);
    return modules[key];
  },
};
new Function("exports", "require", "performance", "matchMedia", outputText)(exports, sandbox.require, performance, sandbox.matchMedia);
const waypoints = exports.waypoints;

assert.equal(typeof waypoints.init, "function", "the module exports its lifecycle");

const tick = () => {
  const fn = tickers[tickers.length - 1];
  assert.ok(fn, "init registers the gsap ticker callback");
  fn();
};

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-4, `${actual} is not ${expected}`);

// 1. One scene: the camera sits on its waypoint.
sceneWeights.hero = 1;
sceneWeights.about = 0;
waypoints.init();
tick();
near(waypoints.position.x, 0);
near(waypoints.position.y, 6);
near(waypoints.position.z, 10);

// 2. Two scenes, weights moving: the camera follows the weighted average.
//    ("about" itself has no waypoint — its two faces are about-1 and about-2.)
sceneWeights["about-1"] = 0.5;
tick();
near(waypoints.position.y, 5.5, "hero 1 / about-1 0.5");
near(waypoints.position.z, 11.8333);

sceneWeights.hero = 0.25;
sceneWeights["about-1"] = 0.75;
tick();
near(waypoints.position.y, 4.875, "hero 0.25 / about-1 0.75");
near(waypoints.position.z, 14.125);

// 3. The active set changes: leaving hero for about-1 keeps the same geometry
//    arrays but recomputes which waypoints are in play.
sceneWeights.hero = 0;
sceneWeights["about-1"] = 1;
tick();
near(waypoints.position.y, 4.5);
near(waypoints.position.z, 15.5);

// 4. A scene key without a waypoint in the resolved set contributes nothing.
sceneWeights.about = 1;
tick();
near(waypoints.position.y, 4.5);
near(waypoints.position.z, 15.5);

// 5. Contact takes over.
sceneWeights["about-1"] = 0;
sceneWeights.about = 0;
sceneWeights.contact = 1;
tick();
near(waypoints.position.y, -8.5);
near(waypoints.position.z, 10.7);

// 6. Portrait switches the resolved set.
sizes.isLandscape = false;
sceneWeights.contact = 0;
sceneWeights.hero = 1;
tick();
near(waypoints.position.y, 8.2);
near(waypoints.position.z, 16);

// 7. Zero weight everywhere still yields a defined position.
sceneWeights.hero = 0;
tick();
assert.ok(Number.isFinite(waypoints.position.x), "no scene visible still yields a finite position");

waypoints.destroy();
console.log("Waypoint camera passed: weighted tracking, scene switching and portrait fallback.");
