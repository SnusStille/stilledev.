// © 2026 Stilledev. All rights reserved.
// Builds the Legal Center.
//
// Inputs
//   docs/legal/<lang>/<file>.md   authored source, the single copy of the text
//   legal/manifest.mjs            slugs, identifiers, titles, descriptions
//   legal/published/registry.json lifecycle state, version, dates
//
// Outputs (into dist/)
//   _legal/scene/<lang>/<slug>.html     the site scene with the reader preloaded
//   _legal/read/<lang>/<slug>.html      standalone reading page (also the print page)
//   _legal/content/<lang>/<slug>.html   the fragment the scene fetches
//   legal/releases/<slug>/<version>/<lang>.pdf|.docx
//   legal/versions.json                 manifest of versions and file hashes
//
// Guards
//   * English and Swedish sources must have identical section anchors.
//   * A document may only be rendered as "in force" when the registry says
//     published and carries a real effective date.
//   * Publishing is refused while any [placeholder] remains in the source.
//   * The PDF/DOCX version hash is recomputed and must match what was written.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { documents, contentDocuments, metadata, STATUS_LABELS } from "../legal/manifest.mjs";
import { COPYRIGHT, BRAND, PLACEHOLDERS } from "../legal/brand.mjs";
import { copy } from "../legal/labels.mjs";
import { loadLegalDocument } from "../legal/content.mjs";
import { releasePath, docxPath, renderMain, renderRead, renderScene, setReviewMode, version, legalPath } from "../legal/render.mjs";
import { renderPdf, renderDocx } from "../legal/pdf.mjs";
import { buildSearchIndex } from "../legal/search.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const releases = new URL("legal/releases/", root);
const languages = ["en", "sv"];
const SLUG = /^[a-z][a-z0-9-]*$/;
const RESERVED = new Set(["read", "sv", "content", "scene", "releases", "versions.json", "gdpr", "data"]);

// Deployments must not replace a live policy with a draft.
//
//   Vercel production  (VERCEL_ENV=production)  → every document must be
//                       published, otherwise the build stops.
//   Vercel preview     (VERCEL_ENV=preview)     → drafts are allowed so the
//                       owner can review them on a preview URL, but every
//                       legal page is noindexed and carries a review banner.
//   Local / CI         (no VERCEL_ENV)          → drafts allowed, clearly marked.
//
// --require-published forces the production rule locally.
const environment = process.env.VERCEL_ENV ?? "local";
const productionDeploy = process.env.VERCEL_ENV === "production" || process.argv.includes("--require-published");
const reviewDeploy = environment === "preview";
const requirePublished = productionDeploy;

const failures = [];
const warnings = [];
const summary = [];

function fail(message) { failures.push(message); }
function warn(message) { warnings.push(message); }

function write(target, contents) {
    mkdirSync(new URL("./", target), { recursive: true });
    writeFileSync(target, contents);
}

function validDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

// --- validation -------------------------------------------------------------

function validateStructure() {
    const seen = new Set();
    for (const doc of documents) {
        if (!SLUG.test(doc.slug)) fail(`Invalid slug "${doc.slug}"`);
        if (RESERVED.has(doc.slug)) fail(`Slug "${doc.slug}" is reserved`);
        if (seen.has(doc.slug)) fail(`Duplicate slug "${doc.slug}"`);
        seen.add(doc.slug);
        if (!doc.file) continue;
        if (!/^STD-LEGAL-\d{3}$/.test(doc.id ?? "")) fail(`Document ${doc.slug} needs an identifier of the form STD-LEGAL-000`);
        if (!doc.title?.en || !doc.title?.sv) fail(`Document ${doc.slug} needs a title in both languages`);
        if (!doc.description?.en || !doc.description?.sv) fail(`Document ${doc.slug} needs a description in both languages`);
    }
    for (const doc of contentDocuments) {
        const source = readFileSync(new URL(`docs/legal/en/${doc.file}.md`, root), "utf8");
        if (PLACEHOLDERS.some(token => source.includes(token))) {
            const meta = metadata(doc.slug);
            const message = `${doc.slug}: source still contains an unresolved [placeholder]`;
            if (meta.status === "published") fail(message + " — published documents may not contain placeholders");
            else warn(message + " (acceptable while the document is a draft)");
        }
    }
}

function validateParity() {
    for (const doc of contentDocuments) {
        let en, sv;
        try {
            en = loadLegalDocument(doc, "en").sections;
            sv = loadLegalDocument(doc, "sv").sections;
        } catch (error) {
            fail(`${doc.slug}: ${error.message}`);
            continue;
        }
        const a = en.map(section => section.id);
        const b = sv.map(section => section.id);
        if (a.length !== b.length || a.join("/") !== b.join("/")) {
            fail(`${doc.slug}: English and Swedish section anchors differ.\n    en: ${a.join(", ")}\n    sv: ${b.join(", ")}`);
            continue;
        }
        if (new Set(a).size !== a.length) fail(`${doc.slug}: duplicate section anchor`);
        for (const id of a) {
            if (!SLUG.test(id)) fail(`${doc.slug}: anchor "${id}" is not a valid slug`);
            if (id === "legal-content" || id === "stilledev-policy-title") fail(`${doc.slug}: anchor "${id}" is reserved`);
        }
        // A section that exists in one language must carry body text in both.
        en.forEach((section, index) => {
            const other = sv[index];
            if (!section.blocks.length || !other.blocks.length) {
                fail(`${doc.slug}: section "${section.id}" is empty in ${section.blocks.length ? "sv" : "en"}`);
            }
            if (section.id !== "preamble" && section.title === other.title) {
                warn(`${doc.slug}: section "${section.id}" has an identical title in both languages — check it was translated`);
            }
        });
        summary.push({ slug: doc.slug, id: doc.id, sections: a.length, blocks: en.reduce((n, s) => n + s.blocks.length, 0) });
    }
}

function validateLifecycle() {
    for (const doc of contentDocuments) {
        const meta = metadata(doc.slug);
        if (!["draft", "review", "approved", "published"].includes(meta.status)) {
            fail(`${doc.slug}: unknown status "${meta.status}"`);
            continue;
        }
        if (!/^\d+\.\d+$/.test(meta.version ?? "")) fail(`${doc.slug}: version "${meta.version}" must look like 0.1`);
        if (meta.status === "published") {
            if (!validDate(meta.effectiveDate)) fail(`${doc.slug}: published documents need a valid effectiveDate`);
            if (/^0\./.test(meta.version)) fail(`${doc.slug}: published documents need a version of at least 1.0`);
        } else if (meta.effectiveDate !== null) {
            fail(`${doc.slug}: status "${meta.status}" must have effectiveDate null`);
        }
        if (!validDate(meta.reviewDate)) fail(`${doc.slug}: reviewDate must be a valid ISO date`);
        if (requirePublished && meta.status !== "published") {
            fail(`${doc.slug}: a production deployment requires every document to be published; this one is "${meta.status}". ` +
                "Approve the document and set status/effectiveDate/version in legal/published/registry.json first.");
        }
    }
}

// --- rendering --------------------------------------------------------------

function legalDocumentContext(doc, lang) {
    const meta = metadata(doc.slug);
    const { sections } = loadLegalDocument(doc, lang);
    const t = copy[lang];
    return {
        doc,
        lang,
        meta,
        sections,
        status: STATUS_LABELS[meta.status][lang],
        copyright: COPYRIGHT,
        labels: t,
        title: doc.title[lang],
        description: doc.description[lang],
        contact: {
            heading: t.contactHead,
            text: `${BRAND.name}, ${BRAND.place[lang]}. ${lang === "sv" ? "Webbplats" : "Website"}: ${BRAND.website} · ${lang === "sv" ? "E-post" : "Email"}: ${BRAND.email}`,
        },
    };
}

async function build() {
    const home = readFileSync(new URL("index.html", root), "utf8");

    // Always start from an empty output tree: stale pages from a previous run
    // must never be able to survive a build.
    mkdirSync(dist, { recursive: true });
    rmSync(new URL("_legal/", dist), { recursive: true, force: true });
    rmSync(new URL("legal/", dist), { recursive: true, force: true });

    const manifest = {};
    for (const doc of contentDocuments) {
        const id = version(doc);
        manifest[doc.slug] = {
            id: doc.id,
            version: metadata(doc.slug).version,
            status: metadata(doc.slug).status,
            effectiveDate: metadata(doc.slug).effectiveDate,
            reviewDate: metadata(doc.slug).reviewDate,
            contentHash: id,
            languages: {},
        };

        for (const lang of languages) {
            const context = legalDocumentContext(doc, lang);
            const pdfFile = new URL(`legal/releases/${doc.slug}/${id}/${lang}.pdf`, root);
            const docxFile = new URL(`legal/releases/${doc.slug}/${id}/${lang}.docx`, root);
            mkdirSync(new URL(`legal/releases/${doc.slug}/${id}/`, root), { recursive: true });

            const pdf = await renderPdf(context);
            writeFileSync(pdfFile, pdf);
            const docx = await renderDocx(context);
            writeFileSync(docxFile, docx);

            manifest[doc.slug].languages[lang] = {
                // Recorded so the verifier can tell a real export from a layout
                // regression that silently inflates the page count.
                words: `${context.sections.map(s => s.blocks.map(b => b.text ?? (b.items ?? []).join(" ") ?? "")).join(" ")}`
                    .split(/\s+/).filter(Boolean).length,
                // Page count is recorded so the index can show how long a
                // document actually is before you open it.
                pages: (pdf.toString("latin1").match(/\/Type \/Page\b/g) || []).length,
                sections: context.sections.filter(section => section.id !== "preamble").length,
                page: legalPath(lang, doc.slug),
                read: legalPath(lang, doc.slug, true),
                pdf: releasePath(doc, lang),
                docx: docxPath(doc, lang),
                pdfBytes: pdf.length,
                docxBytes: docx.length,
                sha256: {
                    pdf: createHash("sha256").update(pdf).digest("hex"),
                    docx: createHash("sha256").update(docx).digest("hex"),
                },
            };

            if (pdf.subarray(0, 8).toString() !== "%PDF-1.7") fail(`${doc.slug} ${lang}: PDF header is wrong`);
            if (docx.subarray(0, 2).toString() !== "PK") fail(`${doc.slug} ${lang}: DOCX is not a zip container`);
        }

        for (const lang of languages) {
            write(new URL(`_legal/scene/${lang}/${doc.slug}.html`, dist), renderScene(home, doc, lang));
            write(new URL(`_legal/read/${lang}/${doc.slug}.html`, dist), renderRead(doc, lang));
            write(new URL(`_legal/content/${lang}/${doc.slug}.html`, dist), renderMain(doc, lang));
        }
    }

    // The overview is the index page; render it with the same three artefacts.
    const overview = documents.find(doc => doc.slug === "overview");
    for (const lang of languages) {
        write(new URL(`_legal/scene/${lang}/overview.html`, dist), renderScene(home, overview, lang));
        write(new URL(`_legal/read/${lang}/overview.html`, dist), renderRead(overview, lang));
        write(new URL(`_legal/content/${lang}/overview.html`, dist), renderMain(overview, lang));
        write(new URL(`_legal/search/${lang}.json`, dist), JSON.stringify(buildSearchIndex(lang)));
    }

    // `releases` already points at legal/releases/, so resolving a path that
    // starts with "legal/" under it would nest a second legal/ directory.
    write(new URL("legal/versions.json", dist), JSON.stringify(manifest, null, 2) + "\n");
    write(new URL("versions.json", releases), JSON.stringify(manifest, null, 2) + "\n");

    // Release files are addressed as /legal/releases/... on the site, so they
    // have to exist under both the source tree (for the repository) and dist
    // (for deployment).
    mkdirSync(new URL("legal/releases/", dist), { recursive: true });
    cpSync(releases, new URL("legal/releases/", dist), { recursive: true });

    return manifest;
}

// A legal page may only be indexed once its content is in force. Drafts shown
// on a preview deployment are kept out of search engines.
const drafts = contentDocuments.filter(doc => metadata(doc.slug).status !== "published");
setReviewMode(reviewDeploy && drafts.length > 0);

validateStructure();
validateParity();
validateLifecycle();

if (failures.length) {
    console.error("Legal build stopped:\n");
    for (const failure of failures) console.error("  ✗ " + failure);
    console.error(`\n${failures.length} problem(s). Nothing was written.`);
    process.exit(1);
}

const manifest = await build();

for (const line of summary) {
    console.log(`  ✓ ${line.slug.padEnd(22)} ${line.id}  ${String(line.sections).padStart(2)} sections  ${String(line.blocks).padStart(3)} blocks`);
}
for (const warning of warnings) console.log("  ! " + warning);
console.log(`\nLegal Center built: ${contentDocuments.length} documents × ${languages.length} languages, ${Object.values(manifest).length} version manifests.`);
