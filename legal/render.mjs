import { createHash } from "node:crypto";
import { documents } from "./documents.mjs";

const copy = {
    en: {
        overview: "Overview",
        nav: "Legal navigation",
        heading: "Legal.",
        subtitle: "Built on transparency. Designed around trust.",
        introduction: "Explore the legal framework behind Stilledev, our products, and digital services. Our commitment to transparency extends to how we operate, protect your information, and deliver our technology.",
        documents: "Published policies",
        otherDocuments: "Terms and licensing inquiries",
        askForTerms: "Contact Stilledev for the terms that apply to your service, purchase or project.",
        copyLink: "Copy link",
        copyLinkTo: "Copy link to",
        linkCopied: "Link copied",
        contents: "On this page",
        effective: "Effective date",
        updated: "Last updated",
        version: "Version",
        noDate: "Unspecified",
        pdf: "Download PDF",
        print: "Print",
        printVersion: "Print version",
        inquiry: "Legal inquiries",
        contact: "For questions regarding our legal framework, privacy practices, or contractual terms, please contact Stilledev.",
        settings: "Open cookie settings",
        request: "Email a privacy request",
        copyAddress: "Copy email address",
        copied: "Email address copied",
        skip: "Skip to content",
        close: "Close ×",
        audio: "Toggle audio",
        work: "Work",
    },
    sv: {
        overview: "Översikt",
        nav: "Juridiska dokument",
        heading: "Juridik.",
        subtitle: "Byggt på öppenhet. Utformat för förtroende.",
        introduction: "Här hittar du den juridiska informationen om Stilledev, våra produkter och digitala tjänster. Vi vill vara tydliga med hur vi arbetar, skyddar dina uppgifter och levererar våra tjänster.",
        documents: "Publicerade policyer",
        otherDocuments: "Frågor om villkor och licenser",
        askForTerms: "Kontakta Stilledev för villkoren som gäller din tjänst, ditt köp eller ditt projekt.",
        copyLink: "Kopiera länk",
        copyLinkTo: "Kopiera länk till",
        linkCopied: "Länken kopierades",
        contents: "På den här sidan",
        effective: "Ikraftträdandedatum",
        updated: "Senast uppdaterad",
        version: "Version",
        noDate: "Ej angivet",
        pdf: "Ladda ner PDF",
        print: "Skriv ut",
        printVersion: "Utskriftsversion",
        inquiry: "Juridiska frågor",
        contact: "Kontakta Stilledev om du har frågor om våra juridiska dokument, hur vi hanterar personuppgifter eller vilka avtalsvillkor som gäller.",
        settings: "Öppna cookieinställningar",
        request: "Mejla en begäran om dina rättigheter",
        copyAddress: "Kopiera e-postadressen",
        copied: "E-postadressen kopierades",
        skip: "Hoppa till innehållet",
        close: "Stäng ×",
        audio: "Slå på eller av ljudet",
        work: "Projekt",
    },
};

export const overview = { slug: "overview", title: { en: "Legal", sv: "Juridik" } };
export const editions = [overview, ...documents];
export const origin = "https://stilledev.se";
export const legalPath = (lang, slug, read = false) =>
    "/legal" + (read ? "/read" : "") + (lang === "sv" ? "/sv" : "") + (slug === "overview" ? "" : "/" + slug);

const escape = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const number = index => String(index + 1).padStart(2, "0");
const email = '<a href="mailto:info@stilledev.se">info@stilledev.se</a>';
const isPublished = doc => Boolean(doc.sections);
const policies = documents.filter(isPublished);
const inquiries = documents.filter(doc => !isPublished(doc));

export const version = doc => createHash("sha256")
    .update(JSON.stringify([doc.slug, doc.title, doc.description, doc.updated, doc.effective, doc.sections]))
    .digest("hex").slice(0, 12);
export const releasePath = (doc, lang) => `/legal/releases/${doc.slug}/${version(doc)}/${lang}.pdf`;

function time(date, lang) {
    if (!date) return copy[lang].noDate;
    const value = new Intl.DateTimeFormat(lang === "sv" ? "sv-SE" : "en-GB", {
        dateStyle: "long", timeZone: "UTC",
    }).format(new Date(date));
    return `<time datetime="${date}">${value}</time>`;
}

function nav(lang, current, read) {
    return `<ul class="legal-nav-list">${[overview, ...policies, ...inquiries].map(doc => {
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
        <button class="legal-control" type="button" data-copy-link="${path}" data-copy-done="${t.linkCopied}" aria-label="${t.copyLinkTo} ${escape(title)}" hidden>${t.copyLink}</button>
        <span class="legal-feedback" role="status" data-copy-feedback></span>
    </div>`;
}

function legalSections(doc, lang, printable) {
    return doc.sections[lang].map(([id, title, paragraphs], i) => `
        <section class="legal-section" id="${id}" tabindex="-1">
            <div class="legal-section-heading">
                <h2><span aria-hidden="true">${number(i)}</span>${escape(title)}</h2>
                ${printable ? "" : sectionLink(doc, lang, id, title)}
            </div>
            ${paragraphs.map(p => `<p>${printable ? inPrint(p) : p}</p>`).join("")}
            ${!printable && ((doc.slug === "cookies" && id === "duration") || (doc.slug === "privacy" && id === "browser-storage"))
                ? `<button class="legal-control" type="button" data-cookie-settings hidden>${copy[lang].settings}</button>` : ""}
            ${doc.slug === "privacy" && id === "rights" ? `<div class="legal-actions legal-request">
                <a href="mailto:info@stilledev.se?subject=Privacy%20request">${copy[lang].request}</a>
                ${printable ? "" : `<button class="legal-control" type="button" data-copy-text="info@stilledev.se" data-copy-done="${copy[lang].copied}" hidden>${copy[lang].copyAddress}</button>
                <span class="legal-feedback" role="status" data-copy-feedback></span>`}
            </div>` : ""}
        </section>`).join("");
}

function contact(lang) {
    return `<footer class="legal-contact"><h2>${copy[lang].inquiry}</h2><p>${copy[lang].contact}</p>${email}</footer>`;
}

function overviewRows(docs, lang, read) {
    return `<ul>${docs.map(doc => `
        <li><a href="${legalPath(lang, doc.slug, read)}">
            <span class="legal-index-title"><strong>${escape(doc.title[lang])}</strong>
                ${isPublished(doc) ? `<span>${escape(doc.description[lang])}</span>` : ""}</span>
            <span class="legal-index-arrow" aria-hidden="true">→</span>
        </a></li>`).join("")}</ul>`;
}

function overviewList(lang, read) {
    const t = copy[lang];
    return `<section class="legal-index legal-index--policies">
        <h2>${t.documents}</h2>
        ${overviewRows(policies, lang, read)}
    </section>
    <section class="legal-index legal-index--inquiries">
        <h2>${t.otherDocuments}</h2>
        <p>${t.askForTerms}</p>
        ${overviewRows(inquiries, lang, read)}
    </section>`;
}

function documentBody(doc, lang, read, printable) {
    const t = copy[lang];
    if (doc === overview) return `
        <header class="legal-header">
            <h1 id="stilledev-policy-title" tabindex="-1">${t.heading}</h1>
            <p class="legal-subtitle">${t.subtitle}</p>
            <p class="legal-intro">${t.introduction}</p>
        </header>${overviewList(lang, read)}`;

    const headline = `<h1 id="stilledev-policy-title" tabindex="-1">${escape(doc.title[lang])}</h1>`;
    if (!isPublished(doc)) return `
        <header class="legal-header">${headline}<p class="legal-intro">${escape(doc.description[lang])}</p></header>
        <div class="legal-inquiry"><p>${doc.inquiry[lang]}</p></div>`;

    const action = read
        ? `<button type="button" class="legal-control" data-legal-print hidden>${t.print}</button>`
        : `<a href="${legalPath(lang, doc.slug, true)}" target="_blank" rel="noopener">${t.printVersion}</a>`;
    const links = doc.sections[lang].map(([id, title]) => `<li><a href="${read ? "" : legalPath(lang, doc.slug)}#${id}">${escape(title)}</a></li>`);
    return `<header class="legal-header">${headline}
        <p class="legal-intro">${escape(doc.description[lang])}</p>
        <dl class="legal-meta">
            <div><dt>${t.effective}</dt><dd>${time(doc.effective, lang)}</dd></div>
            <div><dt>${t.updated}</dt><dd>${time(doc.updated, lang)}</dd></div>
            <div><dt>${t.version}</dt><dd><code>${version(doc)}</code></dd></div>
        </dl>
        ${printable ? "" : `<div class="legal-actions"><a href="${releasePath(doc, lang)}" download="stilledev-${doc.slug}-${lang}-${version(doc)}.pdf">${t.pdf} <span aria-hidden="true">↓</span></a>${action}</div>`}
    </header>
    ${!printable && links.length > 3 ? `<details class="legal-toc"><summary>${t.contents}</summary><ol>${links.join("")}</ol></details>` : ""}
    ${legalSections(doc, lang, printable)}`;
}

export function renderMain(doc, lang, read = false, printable = false) {
    const t = copy[lang];
    const path = legalPath(lang, doc.slug);
    const label = escape(doc.title[lang]);
    return `<main class="legal-main" lang="${lang}" data-legal-path="${path}" data-legal-title="${label} · Stilledev">
        ${printable ? "" : `<a class="legal-skip" href="${read ? "" : path}#legal-content">${t.skip}</a>
        <div class="legal-chrome">
            <a class="legal-home" href="/" aria-label="Stilledev"><img src="/assets/meta/stilledev.svg?v=7" width="21" height="21" alt="">Stilledev</a>
            ${languageNav(lang, doc, read)}
        </div>`}
        <div class="legal-layout">
            ${printable ? "" : `<nav class="legal-sidebar" aria-label="${t.nav}">${nav(lang, doc, read)}</nav>
            <details class="legal-mobile-nav"><summary>${doc === overview ? t.overview : label}</summary>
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
<title>${escape(doc.title[lang])} · Stilledev</title>
<link rel="canonical" href="${origin + legalPath(lang, doc.slug)}">
${printable ? `<style>${styles}</style>` : `
<meta name="robots" content="noindex">
<link rel="icon" href="/assets/meta/stilledev.svg?v=7" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/stilledev-scene-nav.css">
<link rel="stylesheet" href="/assets/css/stilledev-preferences.css">
<link rel="stylesheet" href="/assets/css/stilledev-policy-scene.css?v=6">
<script src="/assets/js/stilledev-preferences.js?v=2"></script>
<script defer src="/assets/js/stilledev-music.js?v=3"></script>
<script defer src="/assets/js/stilledev-clipboard.js"></script>
<script defer src="/assets/js/stilledev-policy-doc.js?v=4"></script>`}
</head>
<body class="privacy-page legal-page"${lang === "sv" ? ' data-legal-language="sv"' : ""}>
${printable ? "" : `<header class="legal-read-nav"><nav class="stilledev-scene-nav" aria-label="Stilledev">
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
    const title = `${escape(doc.title[lang])} · Stilledev`;
    const desc = escape(doc.description?.[lang] ?? copy[lang].introduction);
    return home
        .replace('<html lang="en"', `<html lang="${lang}"`)
        .replace(/<title>[^<]+<\/title>/, `<title>${title}</title>${doc.inquiry ? '\n    <meta name="robots" content="noindex">' : ""}`)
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
        .replace("<body data-cookie-notice>", `<body data-policy-entry${lang === "sv" ? ' data-legal-language="sv"' : ""}>`)
        .replace("</head>", `<noscript><style>
            html, body { height: auto; overflow: visible; touch-action: auto; background: #0a1116; }
            body[data-policy-entry] > :not(.stilledev-policy-reader) { display: none !important; }
            .stilledev-policy-reader[hidden] { display: block; position: static; overflow: visible; animation: none; background: none; }
            @media print { html, body { background: white; } }
        </style></noscript></head>`)
        .replace(/<noscript><p[\s\S]*?<\/noscript>/, "")
        .replace('aria-labelledby="stilledev-policy-title" hidden></section>',
            `aria-labelledby="stilledev-policy-title" hidden>${renderMain(doc, lang)}</section>`);
}
