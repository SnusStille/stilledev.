// © 2026 Stilledev. All rights reserved.
// Content primitives for the legal source files. A document section is
// { id, title: { en, sv }, blocks: { en: [...], sv: [...] } }.
//
// Inline markup supported in every text string:
//   **bold**              [link text](https://example.com)
//   *italic*              `code`
// Use these sparingly. Block types are intentionally few so the HTML, PDF,
// DOCX and Markdown renderers stay predictable.

export const p = text => ({ type: "p", text });
export const h = text => ({ type: "h", text });
export const ul = items => ({ type: "ul", items });
export const ol = items => ({ type: "ol", items });
export const dl = items => ({ type: "dl", items });
export const note = (text, tone = "info") => ({ type: "note", text, tone });
export const table = (head, rows, caption = null) => ({ type: "table", head, rows, caption });

export const EMAIL = "[info@stilledev.se](mailto:info@stilledev.se)";
