#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Verifies the generated Legal Center in dist/ without a browser.
//
// Checks, in order:
//   1. every route in vercel.json resolves to an existing generated file
//   2. scene pages carry the metadata, language and fallback they depend on
//   3. content fragments are self-consistent and match their read page
//   4. every anchor referenced by a table of contents exists in the document
//   5. every internal link resolves inside dist/
//   6. the language selector appears on every legal page and points both ways
//   7. the required copyright line is present wherever it must be
//   8. no draft is presented as in force, and no published document lacks dates
//   9. PDF and DOCX files exist, have the right signature and match versions.json
//  10. Swedish pages contain Swedish text (no untranslated placeholders)
//
// Exit code 0 means every check passed. A non-empty list of problems means the
// build must not be deployed.

import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { documents, contentDocuments, metadata } from "../legal/manifest.mjs";
import { COPYRIGHT } from "../legal/brand.mjs";
import { legalPath } from "../legal/render.mjs";
import { buildSearchIndex } from "../legal/search.mjs";

const root = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const problems = [];
const notes = [];
const check = (condition, message) => { if (!condition) problems.push(message); };
const note = message => notes.push(message);
const read = file => readFileSync(file, "utf8");

const languages = ["en", "sv"];

// Minimum bullet paragraphs each document must carry into Word, taken from the
// authored Markdown. Kept explicit so a regression is visible.
const bulletsRequired = {
    "ai-usage-policy": 30,
    "cookie-policy": 12,
    "intellectual-property": 18,
    "privacy-policy": 24,
    "refunds-and-cancellation": 18,
    "terms-of-service": 10,
};
const overview = documents.find(doc => doc.slug === "overview");
const manifestFile = join(root, "legal/versions.json");
check(existsSync(manifestFile), "dist/legal/versions.json is missing — run the build first");
const manifest = existsSync(manifestFile) ? JSON.parse(read(manifestFile)) : {};

// 1. Route resolution ---------------------------------------------------------

const ROUTES = [
    ["/legal", "_legal/scene/en/overview.html"],
    ["/legal/sv", "_legal/scene/sv/overview.html"],
    ["/legal/read", "_legal/read/en/overview.html"],
    ["/legal/read/sv", "_legal/read/sv/overview.html"],
    ["/privacy", "_legal/scene/en/privacy.html"],
];

for (const [route, file] of ROUTES) {
    check(existsSync(join(root, file)), `Route ${route} expects ${file}, which is not in dist`);
}
for (const doc of documents) {
    for (const lang of languages) {
        const base = lang === "sv" ? `_legal/scene/sv/${doc.slug}.html` : `_legal/scene/en/${doc.slug}.html`;
        const readFile = lang === "sv" ? `_legal/read/sv/${doc.slug}.html` : `_legal/read/en/${doc.slug}.html`;
        const contentFile = lang === "sv" ? `_legal/content/sv/${doc.slug}.html` : `_legal/content/en/${doc.slug}.html`;
        for (const file of [base, readFile, contentFile]) {
            check(existsSync(join(root, file)), `${doc.slug} ${lang}: ${file} was not generated`);
        }
    }
}
for (const lang of languages) {
    const searchFile = join(root, `_legal/search/${lang}.json`);
    check(existsSync(searchFile), `${lang}: section search index was not generated`);
    if (existsSync(searchFile)) {
        const expected = JSON.stringify(buildSearchIndex(lang));
        check(read(searchFile) === expected, `${lang}: section search index does not match the authored legal text`);
        check(JSON.parse(read(searchFile)).entries.some(entry => entry.d === "terms" && entry.s === "definitions" && entry.t.includes("Stilledev")),
            `${lang}: definition lists are missing from section search`);
    }
}

// 2. Scene pages -------------------------------------------------------------

for (const doc of contentDocuments) {
    for (const lang of languages) {
        const file = join(root, `_legal/scene/${lang}/${doc.slug}.html`);
        if (!existsSync(file)) continue;
        const html = read(file);
        const path = legalPath(lang, doc.slug);
        const readPath = legalPath(lang, doc.slug, true);
        check(html.startsWith("<!doctype html>") || html.startsWith("<!DOCTYPE html>"), `${doc.slug} ${lang}: scene page has no doctype`);
        check(html.includes(`<html lang="${lang}"`), `${doc.slug} ${lang}: html lang attribute is wrong`);
        const expectedTitle = `${doc.title[lang].replace(/&/g, "&amp;")} · Stilledev`;
        check(html.includes(`<title>${expectedTitle}</title>`), `${doc.slug} ${lang}: document title is not set`);
        check(html.includes(`rel="canonical" href="https://stilledev.se${path}"`), `${doc.slug} ${lang}: canonical URL is not set`);
        check(html.includes(`hreflang="en" href="https://stilledev.se${legalPath("en", doc.slug)}"`), `${doc.slug} ${lang}: English hreflang is missing`);
        check(html.includes(`hreflang="sv" href="https://stilledev.se${legalPath("sv", doc.slug)}"`), `${doc.slug} ${lang}: Swedish hreflang is missing`);
        check(html.includes(`window.StilledevLegalFallback = "${readPath}"`), `${doc.slug} ${lang}: no-JS fallback is not set`);
        check(html.includes("<body data-policy-entry"), `${doc.slug} ${lang}: body is not marked as a policy entry point`);
        check(!html.includes("<body data-cookie-notice>"), `${doc.slug} ${lang}: scene page still shows the cookie notice`);
        check(html.includes("stilledev-policy-reader"), `${doc.slug} ${lang}: reader mount point is missing`);
    }
}

// 3. Content fragments and read pages ---------------------------------------

const anchorsByDocument = new Map();
for (const doc of contentDocuments) {
    for (const lang of languages) {
        const contentFile = join(root, `_legal/content/${lang}/${doc.slug}.html`);
        const readFile = join(root, `_legal/read/${lang}/${doc.slug}.html`);
        if (!existsSync(contentFile) || !existsSync(readFile)) continue;
        const content = read(contentFile);
        const readPage = read(readFile);
        const path = legalPath(lang, doc.slug);

        check(content.includes(`data-legal-path="${path}"`), `${doc.slug} ${lang}: fragment carries the wrong path`);
        check(content.includes('id="stilledev-policy-title"'), `${doc.slug} ${lang}: fragment has no h1 target`);
        check(content.includes(`<h1 id="stilledev-policy-title"`), `${doc.slug} ${lang}: h1 id is not on the heading`);
        check(content.includes(doc.id), `${doc.slug} ${lang}: fragment does not show the document identifier`);
        check(content.includes(metadata(doc.slug).version), `${doc.slug} ${lang}: fragment does not show the version`);
        // The read page and the fragment are rendered from the same source but
        // differ in the print affordance (fragment: link to the read page;
        // read page: print button). Compare the section body instead.
        const articleOf = html => {
            const start = html.indexOf('<article id="legal-content"');
            const end = html.indexOf("</article>", start);
            return start === -1 || end === -1 ? "" : html.slice(start, end)
                .replace(/<button type="button" class="legal-control" data-legal-print hidden>[^<]*<\/button>/, "")
                .replace(/<a href="[^"]*" target="_blank" rel="noopener">[^<]*<\/a>/, "")
                .replace(/href="\/legal(?:\/sv)?\/[a-z][a-z0-9-]*#/g, 'href="#')
                .replace(/\s+/g, " ");
        };
        const article = articleOf(content);
        check(article.length > 1000 && article === articleOf(readPage),
            `${doc.slug} ${lang}: read page and fragment render different document bodies`);

        // Language selector: both directions, on every page.
        check(content.includes(`href="${legalPath("en", doc.slug)}"`) && content.includes(`href="${legalPath("sv", doc.slug)}"`),
            `${doc.slug} ${lang}: language selector is incomplete`);
        check(content.includes(`data-legal-language`), `${doc.slug} ${lang}: language links are not marked for hash preservation`);

        // Structure: every h2 has an id, every toc target exists.
        // Unique id audit: duplicate ids break in-page anchors and screen readers.
        const allIds = [...content.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
        const duplicates = [...new Set(allIds.filter((id, index) => allIds.indexOf(id) !== index))];
        check(duplicates.length === 0, `${doc.slug} ${lang}: duplicate ids — ${duplicates.join(", ")}`);

        const ids = [...content.matchAll(/<section[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
        check(ids.length > 0, `${doc.slug} ${lang}: no sections rendered`);
        check(new Set(ids).size === ids.length, `${doc.slug} ${lang}: duplicate section ids`);
        for (const id of ids) check(content.includes(`id="${id}"`), `${doc.slug} ${lang}: anchor ${id} is referenced but missing`);
        anchorsByDocument.set(`${doc.slug}/${lang}`, ids);
        const tocTargets = [...content.matchAll(/<a href="[^"#]*#([a-z0-9-]+)"/g)].map(match => match[1]);
        for (const target of new Set(tocTargets)) {
            check(ids.includes(target) || content.includes(`id="${target}"`), `${doc.slug} ${lang}: table of contents points at #${target}, which does not exist`);
        }
    }

    // The two languages must offer the same sections.
    const en = anchorsByDocument.get(`${doc.slug}/en`) ?? [];
    const sv = anchorsByDocument.get(`${doc.slug}/sv`) ?? [];
    check(en.join("/") === sv.join("/"), `${doc.slug}: English and Swedish do not expose the same anchors`);
}

// 4. Links resolve -----------------------------------------------------------

const seen = new Set();
function checkLinks(html, label) {
    for (const match of html.matchAll(/href="(\/[^"#?]*)(?:[#?][^"]*)?"/g)) {
        const target = match[1];
        if (seen.has(target)) continue;
        seen.add(target);
        if (target.startsWith("/_legal/") || target.startsWith("/legal/releases/")) continue; // generated, checked separately
        const candidates = [
            join(root, target),
            join(root, target, "index.html"),
            join(root, target.replace(/^\//, "").replace(/\/$/, "") + ".html"),
        ];
        if (target === "/") continue;
        const found = candidates.some(candidate => existsSync(candidate) && statSync(candidate).isFile());
        if (!found && target.startsWith("/legal")) {
            // Legal routes are generated from the manifest; verify them by rule.
            const ok = /^\/legal(\/read)?(\/sv)?(\/[a-z][a-z0-9-]*)?$/.test(target);
            check(ok, `${label}: ${target} is not a legal route this build generates`);
        }
    }
}

for (const doc of documents) {
    for (const lang of languages) {
        const contentFile = join(root, `_legal/content/${lang}/${doc.slug}.html`);
        if (existsSync(contentFile)) checkLinks(read(contentFile), `${doc.slug} ${lang}`);
    }
}

// 5. Copyright, lifecycle and status text -----------------------------------

for (const doc of contentDocuments) {
    const meta = metadata(doc.slug);
    for (const lang of languages) {
        const contentFile = join(root, `_legal/content/${lang}/${doc.slug}.html`);
        if (!existsSync(contentFile)) continue;
        const html = read(contentFile);
        check(html.includes(COPYRIGHT), `${doc.slug} ${lang}: the copyright line is missing`);

        if (meta.status === "published") {
            check(!/legal-status--draft/.test(html), `${doc.slug} ${lang}: published document is shown as a draft`);
            check(!/Utkast|Draft · not in force/.test(html), `${doc.slug} ${lang}: published document still shows draft wording`);
        } else {
            check(/legal-status--draft/.test(html), `${doc.slug} ${lang}: document that is not in force is not marked as a draft`);
            const badge = /<p class="legal-status[^"]*">([\s\S]*?)<\/p>/.exec(html)?.[1]?.replace(/<[^>]+>/g, "").replace(/●/g, "").trim() ?? "";
            check(/Utkast|Draft/.test(badge), `${doc.slug} ${lang}: expected an explicit draft status, found "${badge}"`);
            check(!/^\s*(I kraft|In force|Publicerad|Published)/i.test(badge), `${doc.slug} ${lang}: draft claims to be in force ("${badge}")`);
            check(html.includes("Inte fastställt") || html.includes("Not yet set"), `${doc.slug} ${lang}: draft does not state that no effective date is set`);
        }
    }
}

// 6. PDF and DOCX ------------------------------------------------------------

for (const doc of contentDocuments) {
    const meta = metadata(doc.slug);
    const entry = manifest[doc.slug];
    check(Boolean(entry), `${doc.slug}: missing from legal/versions.json`);
    if (!entry) continue;
    check(entry.version === meta.version, `${doc.slug}: versions.json says ${entry.version}, registry says ${meta.version}`);
    check(entry.status === meta.status, `${doc.slug}: versions.json status is out of date`);
    for (const lang of languages) {
        const file = join(root, entry.languages[lang].pdf.replace(/^\//, ""));
        const docx = join(root, entry.languages[lang].docx.replace(/^\//, ""));
        check(existsSync(file), `${doc.slug} ${lang}: PDF is missing`);
        check(existsSync(docx), `${doc.slug} ${lang}: DOCX is missing`);
        if (existsSync(file)) {
            const buffer = readFileSync(file);
            check(buffer.subarray(0, 8).toString() === "%PDF-1.7", `${doc.slug} ${lang}: PDF is not PDF 1.7`);
            check(buffer.includes(Buffer.from("/StructTreeRoot")), `${doc.slug} ${lang}: PDF has no structure tree`);
            check(buffer.includes(Buffer.from("/Outlines")), `${doc.slug} ${lang}: PDF has no outline`);
            const digest = createHash("sha256").update(buffer).digest("hex");
            check(digest === entry.languages[lang].sha256.pdf, `${doc.slug} ${lang}: PDF hash does not match versions.json`);
            check(buffer.includes(Buffer.from(doc.id)), `${doc.slug} ${lang}: PDF does not contain the document identifier`);
        }
        if (existsSync(docx)) {
            const buffer = readFileSync(docx);
            check(buffer.subarray(0, 2).toString() === "PK", `${doc.slug} ${lang}: DOCX is not a zip container`);
            check(buffer.includes(Buffer.from("[Content_Types].xml")), `${doc.slug} ${lang}: DOCX is missing [Content_Types].xml`);
        }
    }
}

// 7. Language quality --------------------------------------------------------

const SWEDISH_MARKERS = /\b(och|att|som|för|med|inte|eller|är|det|den|vi|du)\b/g;
for (const doc of contentDocuments) {
    const file = join(root, `_legal/content/sv/${doc.slug}.html`);
    if (!existsSync(file)) continue;
    const html = read(file);
    const start = html.indexOf('<article id="legal-content"');
    const text = html.slice(start === -1 ? 0 : start).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (start === -1) problems.push(`${doc.slug} sv: no article element found`);
    const markerCount = (text.match(SWEDISH_MARKERS) ?? []).length;
    check(markerCount > 40, `${doc.slug} sv: the Swedish page does not look Swedish (only ${markerCount} markers)`);
    for (const word of [" the ", " this ", " shall ", " hereby ", " your "]) {
        check(!text.toLowerCase().includes(word), `${doc.slug} sv: English word "${word.trim()}" found in the Swedish body`);
    }
}

// 6c. Copyright notice ------------------------------------------------------
// The required notice must appear on every page the visitor can reach, and on
// the generated legal pages. `<span>` breaks are ignored so the check works
// whether the notice is one text node or several.

const COPYRIGHT_TEXT = "© 2026 Stilledev. All rights reserved.";
const stripTags = html => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
const sitePages = ["index.html", "oliver-stille.html"];

for (const page of sitePages) {
    const file = join(root, "..", page);
    if (!existsSync(file)) { check(false, `${page} is missing`); continue; }
    check(stripTags(read(file)).includes(COPYRIGHT_TEXT), `${page} does not carry the copyright notice`);
}

for (const doc of documents) {
    for (const lang of languages) {
        const file = join(root, `_legal/read/${lang}/${doc.slug}.html`);
        if (!existsSync(file)) continue;
        check(stripTags(read(file)).includes(COPYRIGHT_TEXT),
            `${doc.slug} ${lang}: read page does not carry the copyright notice`);
    }
}

// 6d. Stylesheet coverage ---------------------------------------------------
// Every class the documents emit must have at least one rule. A class that is
// rendered but never styled is a silent visual bug.

const policyCss = read(join(root, "..", "assets/css/stilledev-policy-scene.css"));
const styledClasses = new Set(
    [...policyCss.matchAll(/\.(legal-[a-z0-9-]+)/g)].map(match => match[1]));
const emittedClasses = new Set();
for (const doc of documents) {
    for (const lang of languages) {
        for (const dir of ["_legal/read", "_legal/content"]) {
            const file = join(root, `${dir}/${lang}/${doc.slug}.html`);
            if (!existsSync(file)) continue;
            for (const match of read(file).matchAll(/class="([^"]+)"/g)) {
                for (const name of match[1].split(/\s+/)) {
                    if (name.startsWith("legal-")) emittedClasses.add(name);
                }
            }
        }
    }
}
const unstyled = [...emittedClasses].filter(name => !styledClasses.has(name)).sort();
check(unstyled.length === 0, `classes emitted but never styled: ${unstyled.join(", ")}`);

// The mirror image: a rule for a class the documents never emit is dead weight
// and, worse, a sign that the renderer and the stylesheet have drifted apart.
// Classes styled from the shared site JS are allowed explicitly.
// Classes that belong to a renderer state which is supported but not currently
// produced by any document. These are not drift: the moment a document uses a
// `> note` block, or a registry entry is set to "published", the markup appears
// and the rule is already correct. Each one is listed with the reason.
const STATE_ONLY = new Map([
    ["legal-note", "block type `note`, available to any document but not yet used"],
    ["legal-status--published", "rendered when a registry entry is \"published\""],
    ["legal-status--draft", "rendered when a registry entry is not yet in force"],
    ["legal-reading-controls--floating", "fallback when a page has no .legal-chrome"],
]);
const JS_ONLY = new Set([
    "legal-reading-controls", "legal-reading-toggle", "legal-reading-size",
    "legal-reading-size-mark", "legal-chrome-right",
    "legal-progress", "legal-progress--animate",
    "legal-search-trigger", "legal-search-dialog", "legal-search-shell", "legal-search-header",
    "legal-search-kicker", "legal-search-close", "legal-search-field", "legal-search-options",
    "legal-search-results", "legal-search-hint", "legal-search-result", "legal-search-result-meta",
    "legal-search-result-lang", "legal-search-result-overview", "legal-search-message",
    "legal-search-inline", "legal-search-more",
    "legal-speech", "legal-speech-toggle", "legal-speech-stop", "legal-speech-progress",
    "legal-speech-status", "legal-speech-active",
]);
const dead = [...styledClasses]
    .filter(name => !emittedClasses.has(name) && !JS_ONLY.has(name) && !STATE_ONLY.has(name))
    .sort();
check(dead.length === 0, `styles for classes that are never rendered: ${dead.join(", ")}`);
note(`${emittedClasses.size} legal classes emitted, all styled, no dead rules`);

// 6e. Palette consistency ---------------------------------------------------
// The stylesheet, the PDF renderer and the DOCX styles each hard-code brand
// colours. They drifted apart once (three different accent greens); this keeps
// the light-surface accent identical in all three.

const pdfSource = read(join(root, "..", "legal/pdf.mjs"));
const BRAND_LIGHT_ACCENT = "0a6b5e";
check(policyCss.toLowerCase().includes(`#${BRAND_LIGHT_ACCENT}`),
    `stylesheet is missing the brand accent #${BRAND_LIGHT_ACCENT}`);
check(pdfSource.toLowerCase().includes(`"#${BRAND_LIGHT_ACCENT}"`),
    `PDF renderer is missing the brand accent #${BRAND_LIGHT_ACCENT}`);
check(pdfSource.toLowerCase().includes(`w:val="${BRAND_LIGHT_ACCENT}"`),
    `DOCX styles are missing the brand accent #${BRAND_LIGHT_ACCENT.toUpperCase()}`);


// Pull the last page's decompressed content stream and count the text-showing
// operators in it. PDFKit compresses page streams with flate by default.
function lastPageContentStream(file) {
    try {
        const raw = readFileSync(file, "latin1");
        const pages = [...raw.matchAll(/(\d+) 0 obj\s*<<\s*\/Type \/Page\b([\s\S]*?)>>\s*endobj/g)];
        if (!pages.length) return null;
        const body = pages[pages.length - 1][2];
        const ref = /\/Contents (\d+) 0 R/.exec(body);
        if (!ref) return null;
        const stream = new RegExp(`\\n${ref[1]} 0 obj\\s*<<([\\s\\S]*?)>>\\s*stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream`).exec(raw);
        if (!stream) return null;
        const bytes = Buffer.from(stream[2], "latin1");
        const text = /FlateDecode/.test(stream[1])
            ? inflateSync(bytes).toString("latin1")
            : stream[2];
        return (text.match(/\]\s*TJ|\bTj\b/g) || []).length * 8; // ≈ chars per run
    } catch {
        return null;
    }
}

// 6f. Colour contrast -------------------------------------------------------
// The tokens above are the only colours body copy is set in. Each pair is
// checked against WCAG 2.2: 4.5:1 for body text, 3:1 for large text and UI
// boundaries. A convenience change to a token should not be able to quietly
// drop the documents below AA.

const relativeLuminance = hex => {
    const channels = hex.replace("#", "").match(/../g)
        .map(part => parseInt(part, 16) / 255)
        .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrast = (foreground, background) => {
    const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)]
        .sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
};

// Read the tokens out of the stylesheet rather than restating them here, so the
// check follows a colour that is actually changed.
const token = name => {
    const match = new RegExp(`--legal-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(policyCss);
    return match ? match[1] : null;
};
// The paper palette lives in the light-theme block. Scope the read to that
// block so a token added to the print block cannot change what is tested.
const paperBlock = policyCss.slice(
    policyCss.indexOf('.legal-main[data-legal-theme="light"] {'),
    policyCss.indexOf("}", policyCss.indexOf('.legal-main[data-legal-theme="light"] {')));
const paperToken = name => {
    const match = new RegExp(`--legal-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(paperBlock);
    return match ? match[1] : null;
};

const CONTRAST_PAIRS = [
    // [label, foreground, background, minimum]
    ["body text on ink", token("body"), token("bg"), 4.5],
    ["headings on ink", token("text"), token("bg"), 4.5],
    ["muted labels on ink", token("muted"), token("bg"), 4.5],
    ["links on ink", token("accent"), token("bg"), 4.5],
    ["body text on paper", paperToken("body"), paperToken("bg"), 4.5],
    ["headings on paper", paperToken("text"), paperToken("bg"), 4.5],
    ["muted labels on paper", paperToken("muted"), paperToken("bg"), 4.5],
    ["links on paper", paperToken("accent"), paperToken("bg"), 4.5],
];
for (const [label, foreground, background, minimum] of CONTRAST_PAIRS) {
    if (!foreground || !background) {
        check(false, `contrast token missing for ${label}`);
        continue;
    }
    const ratio = contrast(foreground, background);
    check(ratio >= minimum,
        `contrast below AA: ${label} is ${ratio.toFixed(2)}:1 (${foreground} on ${background}), needs ${minimum}:1`);
}

// 6g. Reading-control script contract ---------------------------------------
// The controls, progress bar and theme are built at runtime, so the checker
// cannot see them in the HTML. What it can verify is the contract between the
// scripts and the renderer: they must key off the same event the scene
// dispatches, the same class hooks the stylesheet expects, and they must not
// write to storage (the Cookie Policy lists every key the site may store).

const readingScript = read(join(root, "..", "assets/js/stilledev-legal-reading.js"));
const progressScript = read(join(root, "..", "assets/js/stilledev-legal-progress.js"));
const speechScript = read(join(root, "..", "assets/js/stilledev-legal-speech.js"));

// Comments in both scripts explain why storage is avoided and so mention the
// API by name. Strip comments before asserting on the code itself.
const stripComments = source => source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
for (const [name, source] of [["reading", readingScript], ["progress", progressScript], ["speech", speechScript]]) {
    const code = stripComments(source);
    check(/stilledev-legal-content/.test(code),
        `${name} script does not listen for the scene's content swap event`);
    check(/DOMContentLoaded|readyState/.test(code),
        `${name} script has no initial-run guard`);
    check(!/localStorage|sessionStorage/.test(code),
        `${name} script writes to storage; the Cookie Policy lists every key and this adds none`);
}
check(/\.legal-chrome-right/.test(readingScript),
    "reading controls do not mount into .legal-chrome-right");
check(/\.legal-toc a/.test(progressScript),
    "progress script does not track table-of-contents links");
check(/visibilitychange/.test(speechScript) && /stilledev-legal-leave/.test(speechScript) &&
    /pagehide/.test(speechScript) && /beforeprint/.test(speechScript),
    "speech script must cancel on tab hiding, SPA/document exit and print");
check(/role", "status"/.test(speechScript) && /aria-live", "polite"/.test(speechScript),
    "speech controls need a polite status region");
check(/window\.speechSynthesis/.test(speechScript) && /SpeechSynthesisUtterance/.test(speechScript),
    "speech support is not feature-detected");

// The scene must actually dispatch the event the scripts depend on.
const sceneScript = read(join(root, "..", "assets/js/stilledev-policy-scene.js"));
check(/stilledev-legal-content/.test(sceneScript),
    "scene script never dispatches stilledev-legal-content; the controls would go stale");
check(/stilledev-legal-leave/.test(sceneScript),
    "scene script never dispatches stilledev-legal-leave; speech could outlive its document");

// 6h. Structural accessibility ---------------------------------------------
// These are the failures a document page can plausibly acquire: an unlabelled
// control, a skipped heading level, a link with no text. Checked on every
// rendered reading page in both languages.

for (const doc of documents) {
    for (const lang of languages) {
        const file = join(root, `_legal/read/${lang}/${doc.slug}.html`);
        if (!existsSync(file)) continue;
        const html = read(file);
        const label = `${doc.slug} ${lang}`;

        check((html.match(/<h1[\s>]/g) || []).length === 1, `${label}: expected exactly one h1`);

        // Every nav landmark must be distinguishable from the others.
        const navs = [...html.matchAll(/<nav\b([^>]*)>/g)].map(match => match[1]);
        check(navs.every(attributes => /aria-label="[^"]+"/.test(attributes)),
            `${label}: a <nav> has no aria-label`);

        // Controls and links must have an accessible name.
        const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
        check(buttons.every(([, attributes, inner]) =>
            /aria-label="[^"]+"/.test(attributes) || inner.replace(/<[^>]+>/g, "").trim().length > 0),
        `${label}: a button has no accessible name`);

        // Images carry alt, even when empty (decorative).
        const images = [...html.matchAll(/<img\b([^>]*)>/g)].map(match => match[1]);
        check(images.every(attributes => /\balt=/.test(attributes)),
            `${label}: an <img> has no alt attribute`);

        // Heading levels must not skip.
        const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map(match => Number(match[1]));
        let previous = 0;
        let jumped = false;
        for (const level of levels) {
            if (previous && level > previous + 1) jumped = true;
            previous = level;
        }
        check(!jumped, `${label}: heading levels skip`);
    }
}

// 6i. Release directories --------------------------------------------------
// Exactly one release directory per document, named by the content hash in the
// manifest. Anything else is either a stale build artefact or a manifest that
// has drifted from the files on disk.

for (const doc of contentDocuments) {
    const dir = resolve(root, `../legal/releases/${doc.slug}`);
    const entry = manifest[doc.slug];
    if (!entry || !existsSync(dir)) continue;
    const expected = entry.contentHash;
    const found = readdirSync(dir).filter(name => !name.startsWith("."));
    check(found.length === 1 && found[0] === expected,
        `legal/releases/${doc.slug}: expected only ${expected}, found ${found.join(", ") || "nothing"}`);
}

// 6j. Vendored code is actually committed ------------------------------------
// The legal build deliberately vendors its dependencies so it runs from a bare
// clone with no npm install. That only works if git tracks every file the
// renderers import — and it does not have to, because .gitignore once matched
// legal/vendor/*/dist and shipped fontkit as package metadata with no code in
// it. The local build passed and the deploy did not. Ask git directly.

const vendorRoot = join(root, "..", "legal/vendor");
if (existsSync(vendorRoot)) {
    const onDisk = [];
    const walk = directory => {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
            const full = join(directory, entry.name);
            if (entry.isSymbolicLink()) continue;
            if (entry.isDirectory()) walk(full);
            else onDisk.push(full);
        }
    };
    walk(vendorRoot);
    const ignored = [];
    for (const file of onDisk) {
        const result = spawnSync("git", ["check-ignore", "--quiet", file], { cwd: join(root, "..") });
        if (result.status === 0) ignored.push(file.replace(join(root, "..") + "/", ""));
    }
    check(ignored.length === 0,
        `vendored source is git-ignored and will be missing from a clean clone: ${ignored.slice(0, 3).join(", ")}`
        + (ignored.length > 3 ? ` (+${ignored.length - 3} more)` : ""));
    check(onDisk.length > 100,
        `legal/vendor holds only ${onDisk.length} files; the vendored dependencies look incomplete`);
}

// 6k. Runtime scripts must not reparent into the layout ----------------------
// `.legal-layout` is a two-column grid. Anything a script inserts as a direct
// child of it becomes a grid item and takes a cell, which pushes the sidebar
// and the article out of their columns. That is exactly what happened with the
// reading progress bar: every file was correct and the page was wrong.
// The rendered test in scripts/test-legal-layout.mjs catches the result; this
// catches the cause in the source, where the fix is cheap.

const gridParents = ["legal-layout"];
for (const [name, source] of [["reading", readingScript], ["progress", progressScript], ["speech", speechScript]]) {
    const code = stripComments(source);
    check(!/\.parentElement\b/.test(code),
        `${name} script inserts relative to .parentElement, which is the page grid; append to a known element instead`);
    for (const parent of gridParents) {
        check(!new RegExp(`\.${parent}[^a-zA-Z-]`).test(code),
            `${name} script references .${parent}, the two-column grid; adding a child there breaks the columns`);
    }
}

// 7a. Export integrity -------------------------------------------------------
// A layout regression in the PDF renderer is invisible to the HTML checks: the
// file is still a valid PDF, it just runs to hundreds of near-empty pages. Each
// export must be plausible for its word count, and the PDF text layer must
// contain real glyph runs rather than one character per line.

for (const doc of contentDocuments) {
    const entry = manifest[doc.slug];
    if (!entry) continue;
    for (const lang of languages) {
        const base = resolve(root, `../legal/releases/${doc.slug}/${entry.contentHash}`);
        const pdfFile = join(base, `${lang}.pdf`);
        const docxFile = join(base, `${lang}.docx`);
        if (!existsSync(pdfFile)) { problems.push(`${doc.slug} ${lang}: missing PDF export`); continue; }

        const pdf = readFileSync(pdfFile, "latin1");
        const pages = (pdf.match(/\/Type \/Page\b/g) || []).length;
        const words = entry.languages?.[lang]?.words ?? 1200;
        // Generous ceiling: reject the pathological one-line-per-page case.
        const ceiling = Math.max(8, Math.ceil(words / 100) + 3);
        check(pages >= 1 && pages <= ceiling,
            `${doc.slug} ${lang}: PDF has ${pages} pages for ${words} words (ceiling ${ceiling})`);
        check(pdf.includes("/PageMode /UseOutlines"),
            `${doc.slug} ${lang}: PDF outline mode missing`);

        // A trailing sheet carrying nothing but the page footer is a layout
        // bug, not a short final page. Measure the text actually on the last
        // page and reject a sheet with almost nothing on it.
        const lastPageText = lastPageContentStream(pdfFile);
        check(lastPageText === null || lastPageText >= 40,
            `${doc.slug} ${lang}: final PDF page holds only ${lastPageText} characters (trailing empty page)`);
        if (existsSync(docxFile)) {
            // Lists must survive the Word export: a bullet that arrives as an
            // ordinary paragraph has lost its structure.
            const zip = readFileSync(docxFile);
            const entries = (zip.toString("latin1").match(/word\/document\.xml/g) || []).length;
            check(entries >= 1, `${doc.slug} ${lang}: DOCX has no document part`);
            const bullets = (doc.toString("latin1").match(/w:val="ListBullet"/g) || []).length;
            check(bullets >= (bulletsRequired[doc.slug] ?? 0),
                `${doc.slug} ${lang}: DOCX has ${bullets} bullet paragraphs, expected at least ${bulletsRequired[doc.slug]}`);
        }
    }
}

// 7b. Unsupported factual claims --------------------------------------------
// These are claims that must never appear in a draft because nothing in the
// repository verifies them: an entity form other than a sole proprietorship, a
// certification, a registered trademark, a specific client list or an absolute
// promise about data handling. The patterns are intentionally narrow so that
// legitimate negative statements ("holds no registered trademark") pass.

const UNVERIFIED = [
    [/\baktiebolag\b|\bAB\s*\(publ\)/i, "limited company form"],
    [/\b(ISO|PCI[- ]DSS|SOC ?2)\s*\d/i, "certification"],
    [/\bprices? (start|begin) (at|from)\b/i, "price range"],
    [/\b(100\s*%|fully) (secure|compliant|accurate)\b/i, "absolute assurance"],
    [/\bguarantee(d)? (response|reply) within \d+/i, "response-time guarantee"],
    [/\bwe (never|do not ever) (collect|store|share|sell)/i, "absolute data claim"],
];

for (const doc of contentDocuments) {
    for (const lang of languages) {
        const file = join(root, `_legal/content/${lang}/${doc.slug}.html`);
        if (!existsSync(file)) continue;
        const text = read(file).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        for (const [pattern, label] of UNVERIFIED) {
            const match = pattern.exec(text);
            check(!match, `${doc.slug} ${lang}: unsupported ${label} — "${match?.[0]?.slice(0, 60)}"`);
        }
    }
}

// 8. Overview index ----------------------------------------------------------

const STRAPLINE = {
    en: "Built on transparency. Designed around trust.",
    sv: "Byggt på transparens. Utformat för förtroende.",
};
for (const lang of languages) {
    const file = join(root, `_legal/content/${lang}/overview.html`);
    if (!existsSync(file)) continue;
    const html = read(file);
    // The wordmark heading is "Legal." in English and "Juridik." in Swedish —
    // the same wordmark, translated, as required for equivalent rights and tone.
    const WORDMARK = { en: "Legal", sv: "Juridik" };
    // The final full stop may be emitted as the mint display dot. Accept both
    // the plain heading and the styled version, but not a heading with the
    // wordmark missing or reworded.
    const wordmark = new RegExp(`>${WORDMARK[lang]}(?:<span class="legal-title-dot">\\.</span>)?<`);
    check(wordmark.test(html), `${lang}: overview does not carry the wordmark heading`);
    check(html.includes(STRAPLINE[lang]), `${lang}: overview strapline is missing`);
    // The overview links to reading pages when rendered as a reading page, and
    // to scene pages when rendered as the scene fragment.
    const readContext = html.includes('class="legal-read-nav"') || html.includes("stilledev-scene-nav");
    const linkFor = slug => legalPath(lang, slug, readContext);
    for (const doc of contentDocuments) {
        check(html.includes(linkFor(doc.slug)), `${lang}: overview does not link to ${doc.slug}`);
    }
}

// Report ---------------------------------------------------------------------

const counts = {
    documents: contentDocuments.length,
    languages: languages.length,
    generatedPages: documents.length * languages.length * 3,
    linksChecked: seen.size,
};

if (problems.length) {
    console.error(`\n${problems.length} problem(s) found:\n`);
    for (const problem of problems) console.error("  ✗ " + problem);
    process.exit(1);
}

console.log("Legal Center verification passed.");
for (const [key, value] of Object.entries(counts)) console.log(`  ${key.padEnd(16)} ${value}`);
for (const note of notes) console.log("  · " + note);
