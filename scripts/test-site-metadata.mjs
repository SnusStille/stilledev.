// © 2026 Stilledev. All rights reserved.
// Public shell metadata, retired pages, native cursor and brand-asset contracts.
// Run: node scripts/test-site-metadata.mjs

import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const bytes = path => readFileSync(new URL("../" + path, import.meta.url));
const exists = path => existsSync(new URL("../" + path, import.meta.url));
let passed = 0;
const failures = [];
const check = (name, condition, detail = "") => {
    if (condition) passed++;
    else failures.push(name + (detail ? ` — ${detail}` : ""));
};

const home = read("index.html");
const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
const studio = graph.find(item => item["@id"] === "https://stilledev.se/#studio");
const person = graph.find(item => item["@type"] === "Person");
check("homepage has stable studio, person and website IDs",
    Boolean(studio && person?.["@id"] === "https://stilledev.se/#person" && graph.some(item => item["@id"] === "https://stilledev.se/#website")));
check("founder points to the local Person entity", studio?.founder?.["@id"] === "https://stilledev.se/#person");
check("footer keeps Studio, Labs and Legal without the unrequested pages",
    /href="\/">Studio<\//.test(home) && /data-labs-entry>Labs<\//.test(home) && /href="\/legal">Legal<\//.test(home) &&
    !/About Oliver|>Websites<|>Projects<|#selected-work|href="\/create-website"|href="\/oliver-stille\/about"/.test(home));

const retiredFiles = [
    "oliver-stille-about.html", "create-website.html", "skapa-hemsida.html",
    "assets/css/stilledev-public.css", "assets/js/stilledev-website-brief.js",
    "assets/meta/oliver-stille-portrait.jpg", "assets/meta/oliver-stille-social.jpg",
];
for (const file of retiredFiles) check(`retired page asset is absent: ${file}`, !exists(file));
check("canonical build does not copy retired documents",
    !/oliver-stille-about|create-website|skapa-hemsida/.test(read("scripts/build-site.sh")));
check("sitemap contains only the studio and Legal URLs", (() => {
    const sitemap = read("sitemap.xml");
    const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
    return urls.length === 9 && urls[0] === "https://stilledev.se/" && urls.slice(1).every(url => url.startsWith("https://stilledev.se/legal"));
})());
check("old discovery URLs redirect home in Vercel config", (() => {
    const redirects = JSON.parse(read("vercel.json")).redirects;
    return ["/oliver-stille/about", "/oliver-stille-about.html", "/create-website", "/create-website.html", "/skapa-hemsida", "/skapa-hemsida.html"]
        .every(source => redirects.some(rule => rule.source === source && rule.destination === "/" && rule.permanent === true));
})());
check("no retired discovery URL has an HTML rewrite",
    !JSON.parse(read("vercel.json")).rewrites.some(rule => /oliver-stille-about|create-website|skapa-hemsida/.test(rule.destination)));

for (const match of home.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
    check(`homepage local asset exists ${match[1]}`, exists(match[1].slice(1)));
}

// Custom trailing pointers cost a perpetual rAF loop. Native pointers remain.
check("studio has no trailing cursor script", !home.includes("stilledev-cursor-trail") && !exists("assets/js/stilledev-cursor-trail.js"));
check("Labs mounts no custom cursor component",
    !read("oliver-portfolio/src/App.vue").includes("Cursor") && !exists("oliver-portfolio/src/components/Cursor.vue"));
check("no custom cursor target hooks remain in Labs", (() => {
    const walk = path => readdirSync(new URL("../" + path, import.meta.url), { withFileTypes: true }).flatMap(entry => {
        const child = `${path}/${entry.name}`;
        return entry.isDirectory() ? walk(child) : entry.name.endsWith(".vue") ? [read(child)] : [];
    });
    return walk("oliver-portfolio/src").every(source => !source.includes("data-cursor="));
})());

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
    check(`favicon ${size}×${size} has real dimensions`, pngSize(`assets/meta/favicon-${size}x${size}.png`).every(value => value === size));
}
for (const [path, size] of [["assets/meta/apple-touch-icon.png", 180], ["assets/meta/stilledev-192.png", 192], ["assets/meta/stilledev-512.png", 512]]) {
    check(`${path} is ${size}×${size}`, pngSize(path).every(value => value === size));
}
{
    const ico = bytes("favicon.ico");
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => ico[6 + index * 16] || 256).sort((a, b) => a - b);
    check("favicon.ico contains 16, 32 and 48px icons", JSON.stringify(sizes) === "[16,32,48]");
    for (const name of ["stilledev", "budai"]) {
        check(`${name} social card is 1200×630`, jpegSize(`assets/meta/${name}-social.jpg`).join("x") === "1200x630");
    }
    for (const file of [
        "oliver-portfolio/src/content/projects/en/budai.ts",
        "oliver-portfolio/src/content/projects/de/budai.ts",
        "oliver-portfolio/src/content/projects/previews/en.ts",
        "oliver-portfolio/src/content/projects/previews/de.ts",
        "templates/conversation.html",
    ]) check(`changed BudAI social card is cache-busted in ${file}`, read(file).includes("/assets/meta/budai-social.jpg?v=2"));
    check("manifest uses the current icon set", read("assets/meta/manifest.json").includes("stilledev-512.png?v=7"));
}

if (failures.length) {
    console.error(`\n${failures.length} failed, ${passed} passed`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}
console.log(`Site metadata and brand assets passed (${passed} checks).`);
