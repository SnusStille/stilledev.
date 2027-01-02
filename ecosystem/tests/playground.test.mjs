import test from "node:test";
import assert from "node:assert/strict";
import { starter, siteFiles, exportFiles, designPrompt, projectFile, readProject, projectHistory } from "../client/playground.js";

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

test("Portable projects round-trip edits to every section without executable content", () => {
  for (const index of [0,1,2]) {
    const draft = starter(index);
    draft.brand = "Göteborg";
    draft.sections[1] = ['<img src=x onerror=alert(1)>', 'Text & test </p><script>1</script>'];
    draft.sections[2][1] = "Ändra min text.";
    const imported = readProject(projectFile(draft));
    assert.deepEqual(imported, draft);
    const page = exportFiles(imported)["index.html"];
    assert.doesNotMatch(page, /<img|<script/);
    assert.match(page, /&lt;img/);
    assert.match(page, /Text &amp; test/);
    assert.match(page, /Ändra min text/);
    assert.match(designPrompt(imported), /Ändra min text/);
    assert.notEqual(starter(index).sections[2][1], draft.sections[2][1]);
    assert.ok(new TextEncoder().encode(projectFile(imported)).length < 16384);
  }
});

test("The project reader accepts only supported designs and bounded plain fields", () => {
  const valid = JSON.parse(projectFile(starter()));
  for (const bad of [
    {version:2}, {format:"unknown"}, {template:"missing"}, {color:-1},
    {color:5}, {color:"1"}, {serif:1}, {title:[]}, {brand:"a".repeat(33)},
    {sections:[["one"]]}, {sections:[null,[],[]]}, {intro:"a\0b"},
    {sections:[["", ""],["",""],["b","x".repeat(181)]]},
  ]) assert.throws(()=>readProject(JSON.stringify({...valid,...bad})));
  assert.throws(()=>readProject(" ".repeat(16384)+projectFile(starter())));
  assert.throws(()=>readProject("not JSON"));
  assert.deepEqual(readProject(JSON.stringify({...valid,html:"<script>",url:"https://example.com"})), starter());
});

test("History coalesces typing and keeps reset, imports and templates reversible", () => {
  const a = projectHistory(starter()), b = projectHistory(starter(1));
  assert.equal(a.hasUndo,false);
  for (const title of ["a","ab","abc"]) a.update({...a.value,title},"title");
  a.undo();
  assert.deepEqual(a.value,starter());
  assert.equal(a.hasUndo,false);
  a.redo();
  assert.equal(a.value.title,"abc");
  a.update(starter());
  a.undo();
  assert.equal(a.value.title,"abc");
  a.update(readProject(projectFile({...starter(),brand:"New studio"})));
  assert.equal(a.hasRedo,false);
  a.undo();
  assert.equal(a.value.title,"abc");
  assert.deepEqual(b.value,starter(1));
  assert.equal(b.hasUndo,false);
  for(let n=0;n<50;n++) a.update({...a.value,title:String(n)});
  for(let n=0;n<40;n++) a.undo();
  assert.equal(a.hasUndo,false);
  assert.equal(a.value.title,"9");
});
