// Bevisar att "se som besökare" faktiskt ändrar vad gaten gör.
let pass = 0, fail = 0;
const check = (l, c, d = "") => { if (c) { pass++; console.log(`  ok    ${l}`); } else { fail++; console.log(`  FAIL  ${l}${d ? " — " + d : ""}`); } };

const { readFileSync } = await import("node:fs");
const { COOKIE } = await import("../lib/release.mjs");

check("preview-cookien heter stilledev_preview", COOKIE.preview === "stilledev_preview", COOKIE.preview);

const src = readFileSync(new URL("../assets/js/stilledev-prelaunch.js", import.meta.url), "utf8");
// Den gamla raden var "inloggad => visa allt", vilket gjorde att ägaren —
// som är inloggad 30 dagar i taget — aldrig kunde se sin egen sajt.
check("gaten står ned bara när devmode uttryckligen är på",
  /stateData\.devmode === true/.test(src),
  "inloggad är inte samma sak som att ha bett om hela sajten");
check("ägare MED preview behandlas som besökare",
  /stateData\.authenticated && stateData\.preview/.test(src));
check("gaten aktiveras för icke-utvecklare", /state\.active = true;/.test(src));

const admin = readFileSync(new URL("../assets/js/stilledev-admin.js", import.meta.url), "utf8");
check("panelen anropar /api/auth/preview", admin.includes('request("/api/auth/preview"'));
check("panelen skickar { action: \"preview\", preview: enabled }", admin.includes("JSON.stringify({ action: \"preview\", preview: enabled })"));
check("panelen läser av BÅDA lägena vid start",
  admin.includes("state.devmode = Boolean(session && session.devmode)") &&
  admin.includes("state.preview = Boolean(session && session.preview)"));
check("panelen kan slå på devmode via session-endpointen",
  admin.includes('action: "devmode"'));
check("panelen kan slå av devmode", admin.includes("function leaveDevmode"));

const html = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
check("det finns en knapp som slår AV läget", html.includes("data-viewas-off"));
check("det finns en länk som slår PÅ läget", html.includes("data-viewas-link"));
check("länken öppnar i ny flik så panelen finns kvar", /data-viewas-link[^>]*target="_blank"/.test(html));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
