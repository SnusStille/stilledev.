// Build-time, section-level search data. Shipping plain text rather than HTML
// keeps both language indexes small and lets the browser return a useful
// excerpt without fetching all fourteen documents on first paint.
import { documents, metadata } from "./manifest.mjs";
import { loadLegalDocument } from "./content.mjs";
import { blocksText } from "./html.mjs";

const pathFor = (lang, slug, read = false) =>
    "/legal" + (read ? "/read" : "") + (lang === "sv" ? "/sv" : "") + (slug === "overview" ? "" : "/" + slug);

export function buildSearchIndex(lang) {
    if (lang !== "en" && lang !== "sv") throw new Error(`Unsupported legal search language: ${lang}`);
    const docs = {}, entries = [];
    for (const doc of documents) {
        const meta = doc.slug === "overview" ? null : metadata(doc.slug);
        docs[doc.slug] = {
            title: doc.title[lang],
            description: doc.description[lang],
            version: meta?.version || "",
            page: pathFor(lang, doc.slug),
            read: pathFor(lang, doc.slug, true),
        };
        entries.push({ d: doc.slug, s: "", h: doc.title[lang], t: doc.description[lang] });
        const { sections } = loadLegalDocument(doc, lang);
        for (const section of sections) {
            if (section.id === "preamble") continue;
            const text = blocksText(section.blocks, lang).replace(/\s+/g, " ").trim();
            if (!text) continue;
            entries.push({ d: doc.slug, s: section.id, h: section.title, t: text });
        }
    }
    return { version: 1, lang, docs, entries };
}
