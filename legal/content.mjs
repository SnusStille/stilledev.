// © 2026 Stilledev. All rights reserved.
// Loads an authored document into the structure all renderers consume.
import { parseSections, readSource } from "./source.mjs";

export function loadLegalDocument(manifestEntry, lang) {
    const markdown = readSource(lang, manifestEntry.file || "overview");
    const all = parseSections(markdown, { lang, file: manifestEntry.file || "overview" });
    return { sections: all };
}

export function titleOf(manifestEntry, lang) {
    return manifestEntry.title[lang];
}
