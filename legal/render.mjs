// © 2026 Stilledev. All rights reserved.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { documents, metadata, STATUS_LABELS } from "./manifest.mjs";
import { BRAND, COPYRIGHT } from "./brand.mjs";
import { copy } from "./labels.mjs";
import { loadLegalDocument } from "./content.mjs";
import { blocksHtml } from "./html.mjs";
import { parseSections, readSource } from "./source.mjs";
import { summaries } from "./summaries.mjs";

export const overview = documents[0];
export const editions = documents;
export const origin = "https://stilledev.se";

// The release manifest is written by the build. It carries the page and section
// counts the overview index shows, so reading one is a file read rather than a
// second parse of every document. Missing on the first build pass, hence the
// empty fallback.
let manifestCache = null;
export function versionManifest() {
    if (manifestCache) return manifestCache;
    try {
        manifestCache = JSON.parse(readFileSync(new URL("./releases/versions.json", import.meta.url), "utf8"));
    } catch {
        manifestCache = {};
    }
    return manifestCache;
}

// Set to true for preview deployments so drafts are never indexed.
export let reviewMode = false;
export function setReviewMode(value) { reviewMode = Boolean(value); }
export const legalPath = (lang, slug, read = false) =>
    "/legal" + (read ? "/read" : "") + (lang === "sv" ? "/sv" : "") + (slug === "overview" ? "" : "/" + slug);

const escapeDocTitle = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const escape = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const email = `<a href="mailto:${BRAND.email}">${BRAND.email}</a>`;

export const version = doc => createHash("sha256")
    .update(JSON.stringify([doc.slug, doc.title, doc.description, contentHash(doc)]))
    .digest("hex").slice(0, 12);

function contentHash(doc) {
    if (!doc.file) return null;
    return ["en", "sv"].map(lang => createHash("sha256").update(readSource(lang, doc.file)).digest("hex")).join("");
}

export const releasePath = (doc, lang) => `/legal/releases/${doc.slug}/${version(doc)}/${lang}.pdf`;
export const docxPath = (doc, lang) => `/legal/releases/${doc.slug}/${version(doc)}/${lang}.docx`;

function time(date, lang) {
    if (!date) return copy[lang].noDate;
    const value = new Intl.DateTimeFormat(lang === "sv" ? "sv-SE" : "en-GB", {
        dateStyle: "long", timeZone: "UTC",
    }).format(new Date(date));
    return `<time datetime="${date}">${value}</time>`;
}

function titleWithMark(title) {
    // The Legal Center's display title ends in a full stop. Painting it as a
    // separate mint dot keeps the wordmark readable at large sizes and stops
    // letter-spacing from pulling the period away from the last letter.
    return escape(title).replace(/\.$/, '<span class="legal-title-dot">.</span>');
}

function documentMeta(doc, lang) {
    const meta = metadata(doc.slug);
    return meta;
}

function nav(lang, current, read) {
    return `<ul class="legal-nav-list">${documents.map(doc => {
        const label = doc === overview ? copy[lang].overview : doc.title[lang];
        return `<li><a href="${legalPath(lang, doc.slug, read)}"${doc === current ? ' aria-current="page"' : ""}>${escape(label)}</a></li>`;
    }).join("")}</ul>`;
}

function languageNav(lang, doc, read) {
    return `<nav class="legal-languages" aria-label="${lang === "sv" ? "Språk" : "Language"}">${["en", "sv"].map(locale =>
        `<a href="${legalPath(locale, doc.slug, read)}" lang="${locale}" hreflang="${locale}" data-legal-language${locale === lang ? ' aria-current="page"' : ""} aria-label="${locale === "en" ? "English" : "Svenska"}">${locale.toUpperCase()}</a>`
    ).join("")}</nav>`;
}

function inPrint(html) {
    return html.replaceAll('href="/legal', `href="${origin}/legal`);
}

function sectionLink(doc, lang, id, title) {
    const t = copy[lang];
    const path = `${legalPath(lang, doc.slug)}#${id}`;
    return `<div class="legal-section-share">
        <button class="legal-control" type="button" data-copy-link="${path}" data-copy-done="${escape(t.linkCopied)}" aria-label="${escape(t.copyLinkTo)} ${escape(title)}" hidden>${t.copyLink}</button>
        <span class="legal-feedback" role="status" data-copy-feedback></span>
    </div>`;
}

function legalSections(doc, lang, allSections, printable) {
    return allSections.map((section, i) => {
        // An untitled lead paragraph is part of the introduction, not a section.
        if (section.id === "preamble") {
            return `<div class="legal-intro legal-lead">${blocksHtml(section.blocks, lang, { printable })}</div>`;
        }
        return `
        <section class="legal-section" id="${section.id}" tabindex="-1">
            <div class="legal-section-heading">
                <h2>${escape(section.title)}</h2>
                ${printable ? "" : sectionLink(doc, lang, section.id, section.title)}
            </div>
            ${blocksHtml(section.blocks, lang, { printable }).replaceAll('href="/legal', printable ? `href="${origin}/legal` : 'href="/legal')}
            ${!printable && doc.slug === "cookies" && section.id === "your-choice"
                ? `<button class="legal-control" type="button" data-cookie-settings hidden>${copy[lang].settings}</button>` : ""}
            ${!printable && doc.slug === "privacy" && section.id === "your-rights" ? `<div class="legal-actions legal-request">
                <a href="mailto:${BRAND.email}?subject=${lang === "sv" ? "Beg%C3%A4ran%20om%20personuppgifter" : "Privacy%20request"}">${lang === "sv" ? "Mejla en begäran om dina rättigheter" : "Email a privacy request"}</a>
                ${printable ? "" : `<button class="legal-control" type="button" data-copy-text="${BRAND.email}" data-copy-done="${escape(copy[lang].linkCopied)}" hidden>${lang === "sv" ? "Kopiera e-postadressen" : "Copy email address"}</button>
                <span class="legal-feedback" role="status" data-copy-feedback></span>`}
            </div>` : ""}
        </section>`;
    }).join("");
}

function contact(lang) {
    const t = copy[lang];
    // The documents are signed by the operator of the business, so a reader
    // can see who stands behind them. The signature is decorative: the name is
    // in the image's <title>, and the formal identity is in the section above,
    // so nothing depends on seeing it.
    return `<footer class="legal-contact">
        <h2>${t.contactHead}</h2>
        <p>${t.contact} ${email}.</p>
        <p class="legal-identity">${escape(BRAND.identity[lang])}</p>
        <p class="legal-signature">
            <img src="/assets/meta/stilledev-signature.svg" width="260" height="52" alt="" loading="lazy">
            <span class="legal-signature-name">${escape(BRAND.operator)}</span>
        </p>
        <p class="legal-copyright">${escape(COPYRIGHT)}</p>
    </footer>`;
}

function overviewRows(lang, read) {
    const t = copy[lang];
    // Every document shares the same lifecycle state, so the state is stated
    // once above the list rather than repeated on all seven rows. What differs
    // per row — its identifier, length and reading formats — is shown instead.
    return `<ul>${documents.slice(1).map(doc => {
        const meta = documentMeta(doc, lang);
        const data = versionManifest()[doc.slug]?.languages?.[lang];
        const facts = [
            `${t.version} ${meta.version}`,
            data ? `${data.sections} ${t.sections}` : null,
            data ? `${t.pages.replace("{n}", data.pages)}` : null,
        ].filter(Boolean).join(" · ");
        return `
        <li data-document="${doc.slug}"${read ? "" : ` data-topics="${escape(loadLegalDocument(doc, lang).sections.map(section => section.title).join(" "))}"`}><a href="${legalPath(lang, doc.slug, read)}">
            <span class="legal-index-title">
                <span class="legal-index-ref">${doc.id}</span>
                <strong>${escape(doc.title[lang])}</strong>
                <span class="legal-index-desc">${escape(doc.description[lang])}</span>
            </span>
            <span class="legal-index-meta">${escape(facts)}</span>
            <span class="legal-index-arrow" aria-hidden="true">→</span>
        </a></li>`;
    }).join("")}</ul>`;
}

function overviewList(lang, read) {
    const t = copy[lang];
    // A single statement of lifecycle state, then the list. Repeating "draft"
    // on all seven rows buried the information that actually differs.
    const anyDraft = documents.slice(1).some(doc => documentMeta(doc, lang).status !== "published");
    return `<section class="legal-index legal-index--policies">
        <div class="legal-index-head">
            <h2>${t.documents}</h2>
            <p class="legal-index-note">${t.aboutVersions}</p>
        </div>
        ${anyDraft ? `<p class="legal-status legal-status--draft"><span aria-hidden="true">●</span> ${escape(STATUS_LABELS.draft[lang])}</p>` : ""}
        ${read ? "" : `<div class="legal-finder" hidden>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15 L22 22"/></svg>
            <input type="search" autocomplete="off" maxlength="96" aria-keyshortcuts="Control+K Meta+K" aria-label="${lang === "sv" ? "Sök i alla dokument och avsnitt" : "Search every document and section"}" placeholder="${lang === "sv" ? "Sök i alla avsnitt…" : "Search every section…"}">
            <output aria-live="polite"></output>
        </div>`}
        ${overviewRows(lang, read)}
    </section>
    <p class="legal-index-footnote">${t.indexNote}</p>`;
}

function shortcuts(lang, read) {
    const links = [
        ["purchase", "prices", "Prices & payment", "Priser och betalning", "M4 5h16v14H4zM4 10h16M8 15h3"],
        ["refunds", "withdrawal-right", "Right of withdrawal", "Ångerrätt", "M8 4 3 9l5 5M3 9h11a5.5 5.5 0 0 1 0 11H9"],
        ["privacy", "your-rights", "Your personal data", "Dina personuppgifter", "M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM9 12l2 2 4-5"],
    ];
    return `<nav class="legal-shortcuts" aria-label="${lang === "sv" ? "Genvägar" : "Quick links"}">
      ${links.map(([slug, id, en, sv, path]) => `<a href="${legalPath(lang, slug, read)}#${id}">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>
        ${lang === "sv" ? sv : en}
        <span aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13 13 3M4 3h9v9"/></svg></span>
      </a>`).join("")}
    </nav>`;
}

// A still base, pivoting beam and two independently suspended pans. Search
// uses the seven lights in the bezel in the same order as the policy list.
function engraving() {
    const marks = documents.slice(1).map((_,i) =>
        `<i style="--bearing:${(i-3)*20}deg"></i>`).join("");
    const part = name => `<img class="scale-${name}" src="/assets/images/legal/${name}.webp" width="720" height="720" alt="" decoding="async">`;
    return `<div class="balance">
      ${part("stand")}${marks}
      <div class="balance-arm">
        ${part("west")}${part("east")}${part("beam")}
        <img class="balance-mark" src="/assets/meta/stilledev.svg?v=8" height="96" width="96" alt="">
      </div>
    </div>`;
}

function plainSummary(doc, lang, read) {
    const points = summaries[doc.slug]?.[lang];
    if (!points) return "";
    const heading = lang === "sv" ? "Kort sagt" : "In brief";
    const note = lang === "sv"
        ? "Tre viktiga punkter. Fulltexten nedan är alltid det som gäller."
        : "Three key points. The full document below always governs.";
    return `<details class="legal-plain-summary" open>
        <summary>${heading}<span>${lang === "sv" ? "Läs först" : "Start here"}</span></summary>
        <p class="legal-plain-summary-note">${note}</p>
        <ul>${points.map(([id, text]) => `<li><a href="${read ? "" : legalPath(lang, doc.slug)}#${id}">${escape(text)}</a></li>`).join("")}</ul>
    </details>`;
}

function documentBody(doc, lang, read, printable) {
    const t = copy[lang];
    if (doc === overview) {
        const parsed = parseSections(readSource(lang, "overview"), { lang, file: "overview" });
        const introMarkdown = readSource(lang, "overview").split(/^##\s/m)[0].replace(/^# .*$/m, "");
        const introBlocks = parseSections(`<!-- id: intro -->\n## Intro\n\n${introMarkdown}`, { lang, file: "overview" })[0].blocks;
        const introduction = `<div class="legal-intro">${blocksHtml(introBlocks, lang, { printable })}</div>`;
        const detailsLabel = lang === "sv" ? "Om studion och våra villkor" : "About the studio and our policies";
        const latestReview = documents.slice(1).map(doc => metadata(doc.slug).reviewDate).filter(Boolean).sort().at(-1);
        return `
        <header class="legal-header legal-header--overview">
            <div class="legal-header-top">
                <p class="legal-kicker">${t.overviewTitle}</p>
                <span class="legal-header-stamp">STD-LEGAL-000<span aria-hidden="true"> · </span>${time(latestReview, lang)}</span>
            </div>
            <h1 id="stilledev-policy-title" tabindex="-1">${titleWithMark(t.heading)}</h1>
            <p class="legal-subtitle">${t.subtitle}</p>
            ${printable ? introduction : `<div class="legal-prism" aria-hidden="true">
                ${engraving()}
            </div>
            ${read ? "" : `<details class="legal-about">
                <summary>${detailsLabel}</summary>
                ${introduction}
            </details>`}`}
        </header>
        ${printable ? "" : shortcuts(lang, read)}
        ${read && !printable ? introduction : ""}
        ${overviewList(lang, read)}
        ${legalSections(doc, lang, parsed.filter(section => section.id !== "preamble"), printable)}`;
    }

    const meta = documentMeta(doc, lang);
    const { sections } = loadLegalDocument(doc, lang);
    const headline = `<h1 id="stilledev-policy-title" tabindex="-1">${escape(doc.title[lang])}</h1>`;
    const status = STATUS_LABELS[meta.status][lang];
    const draft = meta.status !== "published";
    const action = read
        ? `<button type="button" class="legal-control" data-legal-print hidden>${t.print}</button>`
        : `<a href="${legalPath(lang, doc.slug, true)}" target="_blank" rel="noopener">${t.printVersion}</a>`;
    const links = sections.filter(section => section.id !== "preamble")
        .map(section => {
            // Section headings carry their own "1." numbering in the source.
            // The contents list supplies the same numbers typographically, so
            // strip the text prefix there rather than printing it twice.
            const label = section.title.replace(/^\d+(?:\.\d+)*\.?\s+/, "");
            return `<li><a href="${read ? "" : legalPath(lang, doc.slug)}#${section.id}">${escape(label)}</a></li>`;
        });
    return `<header class="legal-header legal-header--doc">
        <div class="legal-header-top">
            <p class="legal-kicker legal-kicker--doc">${doc.id}</p>
            ${draft ? `<p class="legal-status legal-status--draft"><span aria-hidden="true">●</span> ${escape(status)}</p>` : `<p class="legal-status legal-status--published"><span aria-hidden="true">●</span> ${escape(status)}</p>`}
        </div>
        ${headline}
        <p class="legal-intro">${escape(doc.description[lang])}</p>
        <dl class="legal-meta">
            <div><dt>${t.version}</dt><dd><code>${escape(meta.version)}</code></dd></div>
            <div><dt>${t.updated}</dt><dd>${time(meta.reviewDate, lang)}</dd></div>
            <div><dt>${t.effective}</dt><dd>${time(meta.effectiveDate, lang)}</dd></div>
            <div><dt>${t.reference}</dt><dd><code>${doc.id}</code></dd></div>
        </dl>
        ${printable ? "" : `<div class="legal-actions">
            <a href="${releasePath(doc, lang)}" download="stilledev-${doc.slug}-${lang}-${meta.version}.pdf">${t.pdf} <span aria-hidden="true">↓</span></a>
            <a href="${docxPath(doc, lang)}" download="stilledev-${doc.slug}-${lang}-${meta.version}.docx">${t.docx} <span aria-hidden="true">↓</span></a>
            ${action}
        </div>`}
    </header>
    ${printable ? "" : plainSummary(doc, lang, read)}
    ${!printable && links.length > 3 ? `<details class="legal-toc" open><summary>${t.contents}</summary><ol>${links.join("")}</ol></details>` : ""}
    ${legalSections(doc, lang, sections, printable)}`;
}

export function renderMain(doc, lang, read = false, printable = false) {
    const t = copy[lang];
    const path = legalPath(lang, doc.slug);
    const label = escape(doc.title[lang]);
    return `<main class="legal-main" lang="${lang}" data-legal-path="${path}" data-legal-title="${label} · Stilledev">
        ${printable || read ? "" : `<a class="legal-skip" href="${path}#legal-content">${t.skip}</a>`}
        ${printable ? "" : `<div class="legal-chrome">
            <a class="legal-home" href="/" aria-label="Stilledev"><img src="/assets/meta/stilledev.svg?v=8" width="21" height="21" alt=""><span class="legal-home-label">Stilledev</span></a>
            ${languageNav(lang, doc, read)}
        </div>`}
        <div class="legal-layout">
            ${printable ? "" : `<nav class="legal-sidebar" data-label="${escape(t.documentNav)}" aria-label="${t.nav}">${nav(lang, doc, read)}</nav>
            <details class="legal-mobile-nav"><summary><span class="legal-mobile-nav-label">${escape(t.documentNav)}</span><span class="legal-mobile-nav-current">${doc === overview ? t.overview : label}</span></summary>
                <nav aria-label="${t.nav}">${nav(lang, doc, read)}</nav>
            </details>`}
            <article id="legal-content" class="legal-article" tabindex="-1">
                ${documentBody(doc, lang, read, printable)}
                ${contact(lang)}
            </article>
        </div>
    </main>`;
}

export function renderRead(doc, lang, styles = null) {
    const printable = styles !== null;
    const t = copy[lang];
    return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeDocTitle(doc.title[lang])} · Stilledev</title>
${reviewMode ? '<meta name="robots" content="noindex, nofollow">\n<meta name="googlebot" content="noindex, nofollow">' : ""}
<meta name="description" content="${escape(doc.description[lang])}">
<link rel="canonical" href="${origin + legalPath(lang, doc.slug)}">
${printable ? `<style>${styles}</style>` : `
<meta name="robots" content="noindex">
<link rel="stylesheet" href="/assets/css/stilledev-transitions.css?v=7">
<script src="/assets/js/stilledev-page-transition.js?v=8"></script>
<link rel="icon" href="/assets/meta/stilledev-icon.svg?v=8" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/stilledev-scene-nav.css?v=2">
<link rel="stylesheet" href="/assets/css/stilledev-preferences.css">
<link rel="stylesheet" href="/assets/css/stilledev-policy-scene.css?v=21">
<script src="/assets/js/stilledev-preferences.js?v=2"></script>
<script defer src="/assets/js/stilledev-music.js?v=8"></script>
<script defer src="/assets/js/stilledev-clipboard.js"></script>
<script defer src="/assets/js/stilledev-policy-doc.js?v=6"></script>
<script defer src="/assets/js/stilledev-legal-reading.js?v=3"></script>
<script defer src="/assets/js/stilledev-legal-progress.js?v=5"></script>
<script defer src="/assets/js/stilledev-legal-speech.js?v=1"></script>
<script defer src="/assets/js/stilledev-legal-search.js?v=1"></script>`}
</head>
<body class="privacy-page legal-page"${lang === "sv" ? ' data-legal-language="sv"' : ""}>
${printable ? "" : `<a class="legal-skip" href="#legal-content">${t.skip}</a>
<header class="legal-read-nav"><nav class="stilledev-scene-nav" aria-label="Stilledev">
<a href="/work">${t.work}</a>
<button type="button" data-document-music aria-label="${t.audio}" aria-pressed="false"><img src="/assets/images/ui/scene-wave.svg" alt="" width="65" height="22"></button>
<a href="/">${t.close}</a>
</nav></header>`}
${renderMain(doc, lang, true, printable)}
</body></html>`;
}

export function renderScene(home, doc, lang) {
    const path = legalPath(lang, doc.slug);
    const fallback = legalPath(lang, doc.slug, true);
    const title = `${escapeDocTitle(doc.title[lang])} · Stilledev`;
    const desc = escape(doc.description[lang]);
    return home
        .replace('<html lang="en"', `<html lang="${lang}"`)
        .replace(/<title>[^<]+<\/title>/, `<title>${title}</title>`)
        .replace(/(<meta name="description" content=")[^"]+/, `$1${desc}`)
        .replace(/(<meta property="og:title" content=")[^"]+/, `$1${title}`)
        .replace(/(<meta property="og:description" content=")[^"]+/, `$1${desc}`)
        .replace(/(<meta (?:property="og:url"|name="twitter:url") content=")[^"]+/g, `$1${origin}${path}`)
        .replace(/(<meta name="twitter:title" content=")[^"]+/, `$1${title}`)
        .replace(/(<meta name="twitter:description" content=")[^"]+/, `$1${desc}`)
        .replace(/<link [^>]+rel="canonical"[^>]*>/,
            `<link rel="canonical" href="${origin}${path}">
    <link rel="alternate" hreflang="en" href="${origin + legalPath("en", doc.slug)}">
    <link rel="alternate" hreflang="sv" href="${origin + legalPath("sv", doc.slug)}">`)
        .replace("window.StilledevLegalFallback = null;", `window.StilledevLegalFallback = "${fallback}";`)
        .replace("</head>", `${reviewMode ? '<meta name="robots" content="noindex, nofollow">' : ""}</head>`)
        .replace("<body data-cookie-notice>", `<body data-policy-entry${lang === "sv" ? ' data-legal-language="sv"' : ""}>`)
        .replace("</head>", `<noscript><style>
            html, body { height: auto; overflow: visible; touch-action: auto; background: #0a1116; }
            body[data-policy-entry] > :not(.stilledev-policy-reader) { display: none !important; }
            .stilledev-policy-reader[hidden] { display: block; position: static; overflow: visible; animation: none; background: none; }
            @media print { html, body { background: white; } }
        </style></noscript></head>`)
        .replace(/<noscript><p[\s\S]*?<\/noscript>/, "")
        // The pre-launch layer is a home-page concern. This scene is a clone of
        // the home page, so its stylesheet has to be dropped or the countdown
        // and the reveal would arrive on a page that must stay open.
        .replace(/\n?\s*<link [^>]*stilledev-prelaunch\.css[^>]*>/, "")
        .replace('aria-labelledby="stilledev-policy-title" hidden></section>',
            `aria-labelledby="stilledev-policy-title" hidden>${renderMain(doc, lang)}</section>`);
}

export { copy };
