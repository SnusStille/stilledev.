import test from "node:test";
import assert from "node:assert/strict";
import { planEstimate } from "../client/insights.js";
import { rates } from "../server/credits.mjs";
import { plans } from "../server/store.mjs";

test("Activity estimate uses account limits, including exact boundaries", () => {
  for (const [value, name] of [[0,"Free"],[40,"Free"],[41,"Plus"],[400,"Plus"],
    [401,"Pro"],[1150,"Pro"],[1151,"Business"],[1600,"Business"],[1601,undefined]]) {
    assert.equal(planEstimate(plans, rates, value, 0).match, name);
  }
  assert.deepEqual(planEstimate(plans, {chat:2, build:20}, 3, 2), {credits:46, match:"Plus"});
});
