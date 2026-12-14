import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { buildSearchIndex } from "../legal/search.mjs";

let api;
const source = readFileSync(new URL("../assets/js/stilledev-legal-search.js", import.meta.url), "utf8");
runInNewContext(source, {
    document: { readyState: "loading", addEventListener() {}, querySelectorAll() { return []; } },
    __STILLEDEV_SEARCH_TEST__: value => { api = value; }
});
const en = api.prepare(buildSearchIndex("en")), sv = api.prepare(buildSearchIndex("sv"));
const find = (query, both = false) => api.searchIndexes(both ? [{lang:"en",index:en},{lang:"sv",index:sv}] : [{lang:"en",index:en}], query);

const withdrawal = find("withdrawal 14 days");
assert(withdrawal.length >= 2);
assert.equal(withdrawal[0].entry.d, "refunds");
const deletion = find("delete my data");
assert.equal(deletion[0]?.entry.d, "privacy");
assert.equal(deletion[0]?.entry.s, "your-rights", "Natural deletion query ranks GDPR rights first");
const deletionResult = deletion[0];
const excerpt = api.snippet(deletionResult, "delete my data");
assert(excerpt.ranges.length > 0 && excerpt.text.length <= 200, "Synonym match produces a highlighted concise excerpt");
assert(excerpt.text.includes("erased"), "Excerpt centres on the matching deletion right");
const ai = find("AI Act");
assert(ai.length && ai.slice(0, 5).every(match => match.entry.d === "ai"), "AI Act does not match available/contact across other policies");
assert.equal(find("contact").some(match => match.entry.d === "ai" && match.entry.h.includes("AI Act") && match.score > ai[0].score), false);
const swedish = api.searchIndexes([{lang:"sv",index:sv}], "radera uppgifter");
assert(swedish.some(match => match.entry.d === "privacy" && match.entry.s === "your-rights"), "Swedish inflection/synonym finds rättigheter");
const asciiSwedish = api.searchIndexes([{lang:"sv",index:sv}], "angeratt");
assert(asciiSwedish.some(match => match.entry.d === "refunds"), "Diacritic-free Swedish search still finds ångerrätt");
const bilingual = api.searchIndexes([{lang:"sv",index:sv},{lang:"en",index:en}], "withdrawal");
assert(bilingual.some(match => match.lang === "en"), "Opt-in second language returns English sections");
console.log(`Legal search passed (${en.entries.length} EN + ${sv.entries.length} SV indexed entries)`);
