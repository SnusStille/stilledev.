import test from "node:test";
import assert from "node:assert/strict";
import { starter, siteFiles, exportFiles, designPrompt } from "../client/playground.js";

test("Every Playground design exports the preview as a self-contained HTML and CSS pair", () => {
  for (const index of [0,1,2]) {
    const draft = starter(index);
    const preview = siteFiles(draft);
    const files = exportFiles(draft);
    assert.deepEqual(Object.keys(files), ["index.html","style.css"]);
    assert.ok(files["index.html"].includes(preview["index.html"]));
    assert.equal(files["style.css"], preview["style.css"]);
    assert.match(files["index.html"], /href="style.css"/);
    assert.match(files["index.html"], /name="viewport"/);
    assert.doesNotMatch(Object.values(files).join(""), /https?:|<script|@import/);
    for (const id of ["more","top"]) {
      assert.ok(files["index.html"].includes('href="#' + id + '"'));
      assert.ok(files["index.html"].includes('id="' + id + '"'));
    }
    const colors = new Set();
    for (let color=0; color<5; color++) {
      const current = {...draft, color};
      const hex = siteFiles(current)["style.css"].match(/--accent:(#[a-f0-9]{6})/)[1];
      assert.ok(designPrompt(current).includes(hex));
      colors.add(hex);
    }
    assert.equal(colors.size, 5);
  }
});

test("Draft text stays plain text in titles, buttons and page content", () => {
  const item = starter();
  const value = 'Åska & Form</title><script>alert(1)</script>';
  const changed = {...item,brand:value,title:value,intro:value,action:value};
  const page = exportFiles(changed)["index.html"];
  assert.doesNotMatch(page, /<script>/);
  assert.equal(page.match(/Åska &amp; Form&lt;\/title&gt;/g).length, 6);
  assert.equal(siteFiles(changed)["style.css"].includes(value), false);
  assert.deepEqual(starter(),item);
});

test("Blank fields and typography are consistent between export and the Build prompt", () => {
  const item = {...starter(1),title:"  ",brand:"Äng",serif:false};
  const files = exportFiles(item);
  assert.match(files["style.css"], /font-family:Arial,sans-serif/);
  const prompt = designPrompt(item);
  assert.match(prompt, /bold sans-serif/);
  for (const text of [starter(1).title, "Äng", item.intro, item.action]) {
    assert.ok(files["index.html"].includes(text));
    assert.ok(prompt.includes(text));
  }
});
