// © 2026 Stilledev. All rights reserved.
// Parses the authored Markdown in docs/legal/<lang>/<file>.md into sections.
//
// Syntax (deliberately small so every renderer behaves identically):
//   # Title                       document title (ignored; the manifest owns it)
//   <!-- id: stable-anchor -->    required immediately above every heading
//   ## Heading text
//   Paragraph with **bold**, *italic*, [link](https://…), `code`.
//   - bullet   /   1. ordered
//   > Note paragraph
//   | a | b |    pipe table; a leading | --- | row marks the header row
//
// Text before the first anchored heading becomes the "preamble" section.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const ID = /^\s*<!--\s*id:\s*([a-z0-9-]+)\s*-->\s*$/;

export function sourcePath(lang, file) {
    return fileURLToPath(new URL(`docs/legal/${lang}/${file}.md`, root));
}

export function readSource(lang, file) {
    return readFileSync(sourcePath(lang, file), "utf8").replace(/\r\n/g, "\n");
}

function parseTable(lines) {
    const rows = lines.map(line => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim()));
    const separator = rows.findIndex(row => row.every(cell => /^:?-{2,}:?$/.test(cell)));
    if (separator === -1) return { type: "table", head: null, rows };
    return { type: "table", head: separator === 0 ? null : rows[separator - 1], rows: rows.slice(separator + 1) };
}

export function parseSections(markdown, { lang = "en", file = "unknown" } = {}) {
    const sections = [];
    let current = null;
    let paragraph = [];
    let list = null;
    let table = null;
    let note = null;
    let pendingId = null;

    const flushParagraph = () => {
        if (!paragraph.length) return;
        if (!current) throw new Error(`${file} (${lang}): text before the first section heading: "${paragraph[0].slice(0, 60)}"`);
        current.blocks.push({ type: "p", text: paragraph.join(" ") });
        paragraph = [];
    };
    const flushList = () => {
        if (list && current) current.blocks.push(list);
        list = null;
    };
    const flushTable = () => {
        if (table && current) current.blocks.push(parseTable(table));
        table = null;
    };
    const flushNote = () => {
        if (note && current) current.blocks.push({ type: "note", text: note.join(" ") });
        note = null;
    };
    const flushAll = () => { flushParagraph(); flushList(); flushTable(); flushNote(); };

    for (const line of markdown.split("\n")) {
        const idMatch = ID.exec(line);
        if (idMatch) { pendingId = idMatch[1]; continue; }
        if (/^\s*$/.test(line)) { flushAll(); continue; }
        if (/^#\s+/.test(line)) { flushAll(); continue; }

        const heading = /^##\s+(.*)$/.exec(line);
        if (heading) {
            flushAll();
            if (current) sections.push(current);
            current = null;
            if (!pendingId) throw new Error(`${file} (${lang}): heading "${heading[1]}" needs an <!-- id: … --> line above it`);
            if (sections.some(s => s.id === pendingId)) throw new Error(`${file} (${lang}): duplicate anchor "${pendingId}"`);
            current = { id: pendingId, title: heading[1].trim(), blocks: [] };
            pendingId = null;
            continue;
        }

        if (!current) {
            current = { id: "preamble", title: "", blocks: [] };
        }

        const noteLine = /^>\s?(.*)$/.exec(line);
        if (noteLine) {
            flushParagraph(); flushList(); flushTable();
            note ||= [];
            note.push(noteLine[1]);
            continue;
        }
        flushNote();

        const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
        if (bullet) {
            flushParagraph(); flushTable();
            if (!list || list.type !== "ul") { flushList(); list = { type: "ul", items: [] }; }
            list.items.push(bullet[1]);
            continue;
        }
        const ordered = /^\s*\d+\.\s+(.*)$/.exec(line);
        if (ordered) {
            flushParagraph(); flushTable();
            if (!list || list.type !== "ol") { flushList(); list = { type: "ol", items: [] }; }
            list.items.push(ordered[1]);
            continue;
        }
        if (/^\s*\|/.test(line)) {
            flushParagraph(); flushList();
            table ||= [];
            table.push(line);
            continue;
        }

        flushList(); flushTable();
        paragraph.push(line.trim());
    }
    flushAll();
    if (current) sections.push(current);
    if (!sections.length) throw new Error(`${file} (${lang}): no sections found`);

    // A preamble only exists when prose precedes the first anchored heading;
    // drop an accidental empty one.
    return sections.filter(section => section.id !== "preamble" || section.blocks.length);
}

export function loadDocument(lang, file) {
    return parseSections(readSource(lang, file), { lang, file });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    const [lang = "en", file] = process.argv.slice(2);
    console.log(JSON.stringify(parseSections(readSource(lang, file), { lang, file }), null, 2));
}
