#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// The palette, wired end to end.
//
// A command palette fails in two ways that look identical on screen: it does
// not open, or it opens and every command does nothing. The second is worse,
// because the list of commands is right there proving it is broken.
//
// So this does not ask whether the word "palette" appears in the file. It asks
// whether the three elements it binds to exist in the markup, whether every
// selector its commands reach for is one the page actually has, and whether
// every anchor it jumps to is a section that is on the page. A command whose
// selector is missing throws on the click, and this is the only kind of test
// that notices before the owner does.
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../assets/js/stilledev-admin.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../assets/css/stilledev-admin.css", import.meta.url), "utf8");

let pass = 0, fail = 0;
const check = (l, c, d = "") => { if (c) { pass++; console.log(`  ok    ${l}`); } else { fail++; console.log(`  FAIL  ${l}${d ? " — " + d : ""}`); } };

check("paletten finns i markupen", html.includes("data-palette"));
check("den har ett inputfält", html.includes("data-palette-input"));
check("den har en lista", html.includes("data-palette-list"));
check("den är dold från början", /data-palette hidden/.test(html));
check("den är en dialog för skärmläsare", /role="dialog"/.test(html) && /aria-modal="true"/.test(html));

check("JS:en hämtar alla tre elementen",
  js.includes('$("[data-palette]")') && js.includes('$("[data-palette-input]")') && js.includes('$("[data-palette-list]")'));
check("Cmd/Ctrl+K öppnar den", js.includes('&& String(event.key).toLowerCase() === "k"') || js.includes('(event.metaKey || event.ctrlKey) && String(event.key).toLowerCase() === "k"'));
check("Esc stänger den", /if \(palette\.open\)[\s\S]{0,200}Escape/.test(js));
check("piltangenter flyttar markeringen", js.includes('event.key === "ArrowDown"'));
check("Enter kör kommandot", js.includes("runCommand(palette.shown[palette.index])"));
check("klick utanför stänger", js.includes("if (event.target === els.palette) closePalette()"));

// Varje kommando måste peka på en selektor som finns i markupen.
const selectors = [...js.matchAll(/\$\("(\[data-[a-z-]+\])"\)/g)].map(m => m[1]);
const fromCommands = [...js.slice(js.indexOf("var commands = ["), js.indexOf("function goTo")).matchAll(/\$\("(\[data-[a-z-]+\])"\)/g)].map(m => m[1]);
const missing = [...new Set(fromCommands)].filter(sel => {
  const attr = /\[(data-[a-z-]+)\]/.exec(sel)[1];
  return !html.includes(attr);
});
check("varje kommando pekar på ett element som finns", missing.length === 0, missing.join(", ") || "alla finns");

const anchors = [...js.slice(js.indexOf("var commands = ["), js.indexOf("function goTo")).matchAll(/goTo\("(#[a-z-]+)"\)/g)].map(m => m[1]);
const missingAnchors = [...new Set(anchors)].filter(a => !html.includes(`id="${a.slice(1)}"`));
check("varje genväg pekar på en sektion som finns", missingAnchors.length === 0, missingAnchors.join(", ") || "alla finns");

check("den går inte att öppna i inloggningsläget", /if \(!els\.palette \|\| els\.panel\.hidden\) return/.test(js));
check("den syns inte i utskrift", /@media print[\s\S]{0,120}admin-palette \{ display: none/.test(css));
check("inputen är 16px så iOS inte zoomar", /admin-palette-input[\s\S]{0,400}font: 400 16px/.test(css));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
