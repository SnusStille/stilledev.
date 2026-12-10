import { readFileSync, writeFileSync } from "node:fs";

const home = readFileSync("index.html", "utf8");
const policy = readFileSync("privacy.html", "utf8");
const reader = '<section class="stilledev-policy-reader" id="stilledev-policy-reader" aria-labelledby="stilledev-policy-title" hidden></section>';
const main = policy.match(/<main>[\s\S]+?<\/main>/)?.[0];
if (!main || !home.includes(reader)) throw new Error("Missing Privacy Notice content or scene mount");
const content = main.replace(/<header[\s\S]*?<\/header>/, "")
    .replace('class="privacy-title"', 'id="stilledev-policy-title" class="privacy-title" tabindex="-1"')
    .replaceAll('href="#', 'href="/privacy#');

const scene = home
    .replace(/<title>[^<]+<\/title>/, "<title>Privacy Notice · Stilledev</title>")
    .replace(/<meta name="description" content="[^"]*">/,
        '<meta name="description" content="How Stilledev EF handles personal data and browser preferences on stilledev.se.">')
    .replace(/<link [^>]+rel="canonical"[^>]*>/, '<link rel="canonical" href="https://stilledev.se/privacy">')
    .replace('<body data-cookie-notice>', '<body data-policy-entry>')
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '<noscript><meta http-equiv="refresh" content="0;url=/privacy/read"></noscript>')
    .replace(reader, reader.replace("</section>", content + "</section>"));
writeFileSync("dist/privacy-scene.html", scene);
