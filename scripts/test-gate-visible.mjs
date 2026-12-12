#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// Does the gate actually hide anything?
//
// The site had a gate with a stylesheet that mentioned it only in a comment.
// data-prelaunch-locked was set on the root by the pre-launch layer, the CSS
// said "the existing chrome reads it to dim restricted destinations", and not
// one selector in any stylesheet contained the attribute. So the flag did
// nothing, the conversation dialog sat in full brightness on every pre-launch
// page, and its four suggestions were live links into a form that ends in an
// email.
//
// That is not a styling fault, it is a missing rule, and a missing rule is
// invisible in a diff. This file is the thing that makes it visible: it reads
// the built stylesheet and the built page and asks whether the elements a
// visitor must not see are actually matched by something.
//
// The sharpest check here is the one that fails if any rule in the file lacks
// the gate selector. A rule without it is not a slightly wrong rule, it is a
// rule that applies to the released site too — which would mean the gate had
// been turned into a permanent deletion of the feature.
import { readFileSync } from "node:fs";

const css = readFileSync("dist/assets/css/stilledev-gate.css", "utf8");
const html = readFileSync("dist/index.html", "utf8");

let pass = 0, fail = 0;
const check = (label, cond, detail = "") => {
  if (cond) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FAIL  ${label}${detail ? " — " + detail : ""}`); }
};

// 1. Dialogen finns i HTML och CSS:en har en regel för dess id.
check("konversationsdialogen finns i den byggda sidan", /id="stilledev-conversation"/.test(html));
check("det finns en display:none-regel för dialogens id",
  /html\[data-prelaunch-locked="true"\]\s+#stilledev-conversation[^{]*\{[^}]*display:\s*none/.test(css));
check("samma regel gäller klassnamnet (för den injicerade kopian)",
  /html\[data-prelaunch-locked="true"\]\s+#stilledev-conversation,\s*\n?\s*html\[data-prelaunch-locked="true"\]\s+\.stilledev-conversation\s*\{[^}]*display:\s*none/.test(css));

// 2. Prompt-listan och de två genvägarna sitter inuti dialogen — alltså dolda med den.
const dialogPart = html.slice(html.indexOf('id="stilledev-conversation"'));
for (const label of ["data-prompt-chip", "data-conversation-brief", "data-conversation-example", "data-select-mode"]) {
  const idx = dialogPart.indexOf(label);
  check(`${label} sitter inuti dialogen (döljs med den)`, idx > -1, idx === -1 ? "hittades inte alls" : "");
}

// 3. Länkarna: finns a.is-restricted-regeln?
check("det finns en regel som dödar pekaren på märkta länkar",
  /a\.is-restricted[^{]*\{[^}]*pointer-events:\s*none/.test(css));

// 4. Viktigast: CSS:en MÅSTE kräva flaggan. Utan den vore den aktiv alltid.
const allSelectors = css.match(/^[^{}/][^{]*\{/gm) || [];
const ungated = allSelectors
  .map(s => s.replace(/\{/, "").trim())
  .filter(sel => !sel.startsWith("@") && sel.length > 0)
  .filter(sel => !/html\[data-prelaunch-locked="true"\]/.test(sel));

check("varje regel är gated på flaggan (annars gäller den för alla, alltid)",
  ungated.length === 0,
  ungated.slice(0, 3).join(" | "));

// 4b. Motorns output: hela #Stage döljs när flaggan står på OCH sidan har
// börjat röra sig. Det är den enda regeln som kan nå canvasen — nav-pilen,
// loggan, prompt-listan ritas där och har inga egna selektorer — och den
// måste vara gated precis som alla andra. Båda flaggorna krävs: en blanket-
// regel utan scrollflaggan gjorde entrén till en svart håla, för scenen är
// gates ansikte och motorn målar först släppt innehåll i canvasen när
// sidan lämnar toppen.
check("motorns output (#Stage) döljs när flaggan är satt och sidan rör sig",
  /html\[data-prelaunch-locked="true"\]\[data-prelaunch-scrolled="true"\]\s+#Stage\s*\{[^}]*visibility:\s*hidden/.test(css));
check("scenen syns i vila (ingen villkorslös döljning av Stage)",
  !/html\[data-prelaunch-locked="true"\]\s+#Stage\s*\{[^}]*visibility:\s*hidden/.test(css));
check("samtyckespanelen inuti Stage får ändå synas",
  /html\[data-prelaunch-locked="true"\]\s+#Stage div:has\(> p a\[href="\/legal\/privacy"\]\)[^{]*\{[^}]*visibility:\s*visible/.test(css));

// 4c. Footern är släpptets chrome och döljs tills den första — samma krav
// som motorns output. visibility, inte display:none: markeringen behåller
// sin plats och målas om när porten lyfts.
check("footern döljs tills den första",
  /html\[data-prelaunch-locked="true"\]\s+\.stilledev-site-footer\s*\{[^}]*visibility:\s*hidden/.test(css));

// 5. Den får inte gömma contact-fältet eller cookiedialogen — då är det en stängd butik.
const mustStay = ["contact-notify", "cookie", "stilledev-site-footer-credit", "home-intro"];
for (const keep of mustStay) {
  const hidden = new RegExp(`display:\\s*none[^}]*\\}(?![\\s\\S]*${keep})`, "i");
  check(`${keep} göms inte av gate.css`,
    !css.includes(keep) || !new RegExp(`[^}]*\\b${keep}\\b[^{]*\\{[^}]*display:\\s*none`).test(css));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
