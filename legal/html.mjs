// © 2026 Stilledev. All rights reserved.
import { inlineHtml, inlinePlain } from "./inline.mjs";

export function blockHtml(block, lang, { printable = false } = {}) {
    switch (block.type) {
        case "p":
            return `<p>${inlineHtml(block.text, lang)}</p>`;
        case "ul":
            return `<ul>${block.items.map(item => `<li>${inlineHtml(item, lang)}</li>`).join("")}</ul>`;
        case "ol":
            return `<ol>${block.items.map(item => `<li>${inlineHtml(item, lang)}</li>`).join("")}</ol>`;
        case "dl":
            return `<dl>${block.items.map(([term, description]) => `<dt>${inlineHtml(term, lang)}</dt><dd>${inlineHtml(description, lang)}</dd>`).join("")}</dl>`;
        case "note":
            return `<p class="legal-note">${inlineHtml(block.text, lang)}</p>`;
        case "table":
            return `<div class="legal-table-wrap"><table class="legal-table">${block.head ? `<thead><tr>${block.head.map(cell => `<th scope="col">${inlineHtml(cell, lang)}</th>`).join("")}</tr></thead>` : ""}<tbody>${block.rows.map(row => `<tr>${row.map(cell => `<td>${inlineHtml(cell, lang)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        default:
            throw new Error(`Unknown block type ${block.type}`);
    }
}

export function blocksHtml(blocks, lang, options = {}) {
    return blocks.map(block => blockHtml(block, lang, options)).join("\n");
}

export function blocksText(blocks, lang) {
    return blocks.map(block => {
        if (block.type === "p" || block.type === "note") return inlinePlain(block.text, lang);
        if (block.type === "ul" || block.type === "ol") return block.items.map(item => "– " + inlinePlain(item, lang)).join("\n");
        if (block.type === "dl") return block.items.map(([term, description]) => `${inlinePlain(term, lang)}: ${inlinePlain(description, lang)}`).join("\n");
        if (block.type === "table") return [block.head, ...block.rows].filter(Boolean).map(row => row.map(cell => inlinePlain(cell, lang)).join(" | ")).join("\n");
        return "";
    }).join("\n\n");
}
