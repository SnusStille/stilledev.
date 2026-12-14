// © 2026 Stilledev. All rights reserved.
// Public discovery, metadata, brand-icon and private website-brief contracts.
// Run: node scripts/test-public-pages.mjs

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const bytes = path => readFileSync(new URL("../" + path, import.meta.url));
const exists = path => existsSync(new URL("../" + path, import.meta.url));
let passed = 0;
const failures = [];
const check = (name, condition, detail = "") => {
    if (condition) passed++;
    else failures.push(name + (detail ? ` — ${detail}` : ""));
};

const pages = [
    { file: "oliver-stille-about.html", url: "/oliver-stille/about", lang: "en" },
    { file: "create-website.html", url: "/create-website", lang: "en" },
    { file: "skapa-hemsida.html", url: "/skapa-hemsida", lang: "sv" },
];

function decode(value) {
    return value.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&([a-z]+);/gi, (all, entity) => ({ quot: '"', apos: "'", nbsp: " " }[entity.toLowerCase()] ?? all));
}
function plain(value) {
    return decode(value.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}
function graph(html) {
    return JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
}

for (const page of pages) {
    const html = read(page.file);
    const title = decode(html.match(/<title>(.*?)<\/title>/)[1]);
    const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
    const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
    check(`${page.url}: exactly one H1`, (html.match(/<h1\b/g) || []).length === 1);
    check(`${page.url}: language is ${page.lang}`, html.includes(`<html lang="${page.lang}">`));
    check(`${page.url}: canonical is clean and absolute`, canonical === "https://stilledev.se" + page.url);
    check(`${page.url}: useful title length`, title.length >= 35 && title.length <= 70, `${title.length} characters`);
    check(`${page.url}: useful description length`, description.length >= 90 && description.length <= 175, `${description.length} characters`);
    check(`${page.url}: explicitly indexable`, /name="robots" content="index,follow/.test(html) && !/noindex/.test(html));
    check(`${page.url}: loads no WebGL engine, client gate or AI chat`,
        !/app\.178|stilledev-prelaunch|stilledev-conversation|<canvas/.test(html));
    check(`${page.url}: uses the dark-background S favicon and 48px PNG`,
        html.includes("/assets/meta/stilledev-icon.svg?v=1") && html.includes("/assets/meta/favicon-48x48.png?v=7"));
    check(`${page.url}: social image has declared 1200×630 dimensions`,
        html.includes('property="og:image:width" content="1200"') && html.includes('property="og:image:height" content="630"'));

    const data = graph(html);
    check(`${page.url}: JSON-LD is a non-empty graph`, Array.isArray(data) && data.length >= 3);
    check(`${page.url}: breadcrumbs resolve to public URLs`,
        JSON.stringify(data.find(item => item["@type"] === "BreadcrumbList")).includes("https://stilledev.se" + page.url));

    for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
        check(`${page.url}: local asset exists ${match[1]}`, exists(match[1].slice(1)));
    }
    check(`${page.url}: canonical build copies HTML into dist`, read("scripts/build-site.sh").includes(page.file),
        "scripts/build-site.sh must copy this file");
}

// Person entity points to the public profile, never the gated Labs shell.
{
    const home = graph(read("index.html"));
    const person = home.find(item => item["@type"] === "Person");
    check("homepage Person schema uses the public profile URL", person?.url === "https://stilledev.se/oliver-stille/about");
    check("homepage has stable studio and website IDs", home.some(item => item["@id"] === "https://stilledev.se/#studio") && home.some(item => item["@id"] === "https://stilledev.se/#website"));
    check("homepage exposes crawlable links to public pages", /href="\/oliver-stille\/about"/.test(read("index.html")) && /href="\/create-website"/.test(read("index.html")));
}

// Hreflang is reciprocal and every FAQ rich-result answer is visible verbatim.
{
    const en = read("create-website.html");
    const sv = read("skapa-hemsida.html");
    for (const [html, other] of [[en, "https://stilledev.se/skapa-hemsida"], [sv, "https://stilledev.se/create-website"]]) {
        check("hreflang includes the other language and x-default",
            html.includes(`href="${other}"`) && html.includes('hreflang="x-default" href="https://stilledev.se/create-website"'));
    }
    for (const [html, lang] of [[en, "en"], [sv, "sv"]]) {
        const faq = graph(html).find(item => item["@type"] === "FAQPage");
        const visible = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)]
            .map(match => ({ q: plain(match[1]), a: plain(match[2]) }));
        check(`${lang} FAQ schema count matches visible FAQs`, faq.mainEntity.length === visible.length && visible.length === 5);
        for (const item of faq.mainEntity) {
            check(`${lang} FAQ is visible verbatim: ${item.name}`, visible.some(row =>
                row.q === plain(item.name) && row.a === plain(item.acceptedAnswer.text)));
        }
    }
}

// Sitemap contains only the intended public discovery additions, with alternates.
{
    const sitemap = read("sitemap.xml");
    for (const page of pages) check(`sitemap includes ${page.url}`, sitemap.includes(`<loc>https://stilledev.se${page.url}</loc>`));
    check("sitemap does not advertise gated Labs or projects",
        !/<loc>https:\/\/stilledev\.se\/(?:oliver-stille<|oliver-stille\/project|work\/|labs<)/.test(sitemap));
    check("sitemap declares the xhtml alternate namespace", sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
}

// Rewrites precede broad Labs routes and the final SPA catch-all.
{
    const config = JSON.parse(read("vercel.json"));
    const sources = config.rewrites.map(rule => rule.source);
    for (const page of pages) {
        const index = sources.indexOf(page.url);
        check(`rewrite exists before catch-all: ${page.url}`, index >= 0 && index < sources.length - 1);
    }
    check("About rewrite precedes general Labs rewrites",
        sources.indexOf("/oliver-stille/about") < sources.indexOf("/oliver-stille/basic"));
}

// PNG IHDR, ICO entries and JPEG SOF dimensions are checked without native tools.
function pngSize(path) {
    const data = bytes(path);
    if (data.readUInt32BE(0) !== 0x89504e47) throw new Error("Not a PNG");
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
}
function jpegSize(path) {
    const data = bytes(path);
    let offset = 2;
    while (offset < data.length) {
        if (data[offset] !== 0xff) { offset++; continue; }
        const marker = data[offset + 1];
        if ([0xc0, 0xc1, 0xc2].includes(marker)) return [data.readUInt16BE(offset + 7), data.readUInt16BE(offset + 5)];
        if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
        offset += 2 + data.readUInt16BE(offset + 2);
    }
    throw new Error("JPEG dimensions not found: " + path);
}
for (const size of [16, 32, 48]) {
    const [w, h] = pngSize(`assets/meta/favicon-${size}x${size}.png`);
    check(`favicon ${size}×${size} has real dimensions`, w === size && h === size);
}
for (const [path, size] of [["assets/meta/apple-touch-icon.png", 180], ["assets/meta/stilledev-192.png", 192], ["assets/meta/stilledev-512.png", 512]]) {
    check(`${path} is ${size}×${size}`, pngSize(path).every(value => value === size));
}
{
    const ico = bytes("favicon.ico");
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => ico[6 + index * 16] || 256).sort((a, b) => a - b);
    check("favicon.ico contains 16, 32 and 48px icons", JSON.stringify(sizes) === "[16,32,48]");
    for (const name of ["stilledev", "budai", "oliver-stille"]) {
        check(`${name} social card is 1200×630`, jpegSize(`assets/meta/${name}-social.jpg`).join("x") === "1200x630");
    }
    const budaiConsumers = [
        "oliver-portfolio/src/content/projects/en/budai.ts",
        "oliver-portfolio/src/content/projects/de/budai.ts",
        "oliver-portfolio/src/content/projects/previews/en.ts",
        "oliver-portfolio/src/content/projects/previews/de.ts",
        "templates/conversation.html",
    ];
    for (const file of budaiConsumers) {
        check(`changed BudAI social card is cache-busted in ${file}`, read(file).includes("/assets/meta/budai-social.jpg?v=2"));
    }
    const manifest = JSON.parse(read("assets/meta/manifest.json"));
    check("manifest uses the new icon set", JSON.stringify(manifest).includes("stilledev-512.png?v=7"));
}

// The brief formatter is pure and honors the existing private-message API limit.
{
    const { createMessage } = require("../assets/js/stilledev-website-brief.js");
    const base = {
        projectType: "A new website",
        goal: "We need a clear website for our studio and new customers.",
        features: ["Contact or enquiry forms", "Multiple languages"],
        timeline: "Within 1–3 months",
        budget: "SEK 20,000–50,000",
        company: "Example AB"
    };
    const en = createMessage(base, "en");
    const sv = createMessage({ ...base, projectType: "En ny hemsida", timeline: "Inom 1–3 månader", budget: "20 000–50 000 kr" }, "sv");
    check("English brief contains human-readable choices", en.includes("Project: A new website") && en.includes("Within 1–3 months") && en.includes("Example AB"));
    check("Swedish brief uses Swedish headings", sv.startsWith("Projektbrief för hemsida") && sv.includes("Önskad tidsram: Inom 1–3 månader"));
    check("brief has no features fallback", createMessage({ ...base, features: [] }, "en").includes("None selected yet"));
    check("brief rejects an empty goal", (() => { try { createMessage({ ...base, goal: "  " }); return false; } catch { return true; } })());
    check("brief enforces the API 2,000-character ceiling", (() => {
        try { createMessage({ ...base, projectType: "x".repeat(120), goal: "x".repeat(700), features: Array(8).fill("x".repeat(100)), timeline: "x".repeat(120), budget: "x".repeat(120), company: "x".repeat(100) }); return false; }
        catch { return true; }
    })());
    const script = read("assets/js/stilledev-website-brief.js");
    check("brief requires an explicit review before fetch", script.indexOf("prepareReview(true)") < script.indexOf('fetch("/api/conversation"'));
    check("brief uses private mode and a per-submission UUID", script.includes('mode: "private"') && script.includes("requestId ||= requestUuid()"));
    check("brief persists no draft, query or preference", !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(script));
    check("brief script is lightweight (<5 KB gzip)", gzipSync(script).length < 5000, `${gzipSync(script).length} bytes`);
    check("public stylesheet is lightweight (<8 KB gzip)", gzipSync(read("assets/css/stilledev-public.css")).length < 8000);
}

if (failures.length) {
    console.error(`\n${failures.length} failed, ${passed} passed`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}
console.log(`Public pages passed (${passed} checks).`);
