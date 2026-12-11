import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { editions, legalPath, releasePath, renderMain, renderRead, renderScene, version } from "../legal/render.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const launch = process.argv.includes("--release-pdfs");
const releases = editions.filter(doc => doc.sections);
const languages = ["en", "sv"];

function validateDocuments() {
    const reserved = new Set(["read", "sv", "gdpr", "data", "releases"]);
    const slug = /^[a-z][a-z0-9-]*$/;
    const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
    for (const doc of editions) {
        if (!slug.test(doc.slug) || reserved.has(doc.slug)) throw new Error(`Invalid or duplicate legal slug: ${doc.slug}`);
        reserved.add(doc.slug);
        if (!doc.sections) continue;
        if (!validDate(doc.updated) || (doc.effective !== null && !validDate(doc.effective))) {
            throw new Error(`Invalid release dates for ${doc.slug}`);
        }
        const keys = doc.sections.en.map(([id]) => id);
        if (!keys.length || keys.some(id => !slug.test(id) || id === "legal-content" || id === "stilledev-policy-title") ||
            new Set(keys).size !== keys.length || doc.sections.sv.map(([id]) => id).join("/") !== keys.join("/")) {
            throw new Error(`Each section of ${doc.slug} needs the same unique anchor in English and Swedish`);
        }
    }
}

function write(target, source) {
    mkdirSync(new URL("./", target), { recursive: true });
    writeFileSync(target, source);
}

function checkRelease(doc, lang) {
    const path = releasePath(doc, lang);
    const file = new URL(path.slice(1), root);
    try {
        if (readFileSync(file).subarray(0, 5).toString() === "%PDF-") return;
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
    throw new Error(`Missing PDF for ${doc.slug} ${lang} version ${version(doc)}. Run node scripts/build-legal.mjs --release-pdfs with Python Playwright and Chromium installed.`);
}

function releasePdfs() {
    const stylesheet = readFileSync(new URL("assets/css/stilledev-policy-scene.css", root), "utf8");
    const work = mkdtempSync(join(tmpdir(), "stilledev-legal-"));
    const outputs = [];
    try {
        for (const doc of releases) {
            for (const lang of languages) {
                try {
                    checkRelease(doc, lang);
                    continue;
                } catch {
                    // Render missing editions without overwriting existing releases.
                }
                const source = join(work, `${doc.slug}-${lang}.html`);
                writeFileSync(source, renderRead(doc, lang, stylesheet));
                outputs.push({
                    output: join(work, `${doc.slug}-${lang}.pdf`),
                    destination: fileURLToPath(new URL(releasePath(doc, lang).slice(1), root)),
                });
            }
        }
        if (!outputs.length) return;
        const result = spawnSync("python3", [fileURLToPath(new URL("scripts/print-legal-pdfs.py", root)), work], {
            timeout: 45_000,
            encoding: "utf8",
            env: { ...process.env, XDG_CONFIG_HOME: join(work, "config"), XDG_CACHE_HOME: join(work, "cache") },
        });
        if (result.status !== 0) throw new Error(`Could not render legal PDFs: ${result.error ?? result.stderr}`);
        for (const { output, destination } of outputs) {
            mkdirSync(dirname(destination), { recursive: true });
            copyFileSync(output, destination);
        }
    } finally {
        rmSync(work, { recursive: true, force: true });
    }
}

validateDocuments();
if (launch) releasePdfs();
for (const doc of releases) {
    for (const lang of languages) checkRelease(doc, lang);
}
if (!launch) {
    const home = readFileSync(new URL("index.html", dist), "utf8");
    for (const doc of editions) {
        for (const lang of languages) {
            write(new URL(`_legal/scene/${lang}/${doc.slug}.html`, dist), renderScene(home, doc, lang));
            write(new URL(`_legal/read/${lang}/${doc.slug}.html`, dist), renderRead(doc, lang));
            write(new URL(`_legal/content/${lang}/${doc.slug}.html`, dist), renderMain(doc, lang));
        }
    }
    cpSync(new URL("legal/releases/", root), new URL("legal/releases/", dist), { recursive: true });
    const manifest = Object.fromEntries(releases.map(doc => [doc.slug, {
        version: version(doc),
        lastUpdated: doc.updated,
        effectiveDate: doc.effective,
        languages: Object.fromEntries(languages.map(lang => [lang, {
            page: legalPath(lang, doc.slug),
            pdf: releasePath(doc, lang),
            sha256: createHash("sha256").update(readFileSync(new URL(releasePath(doc, lang).slice(1), root))).digest("hex"),
        }])),
    }]));
    write(new URL("legal/versions.json", dist), JSON.stringify(manifest, null, 2) + "\n");
}
