// © 2026 Stilledev. All rights reserved.
// Inline markup shared by every renderer and by the translation checks.
// Supported: **bold**, *italic*, [text](url), `code`.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ESCAPES[c]);

export function parseInline(text, lang) {
    // Tokenise in one pass so markup inside link text and vice versa cannot
    // corrupt the output. Deliberately no nesting of the same marker type.
    const tokens = [];
    const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`/g;
    let index = 0;
    let match;
    while ((match = pattern.exec(text))) {
        if (match.index > index) tokens.push({ type: "text", value: text.slice(index, match.index) });
        if (match[1] !== undefined) tokens.push({ type: "strong", value: match[1] });
        else if (match[2] !== undefined) tokens.push({ type: "em", value: match[2] });
        else if (match[3] !== undefined) {
            const url = match[4];
            if (!/^(https?:\/\/|mailto:|\/|#)/.test(url)) throw new Error(`Unsafe link target: ${url} (${lang})`);
            if (url.startsWith("#")) tokens.push({ type: "anchor", value: match[3], href: url });
            else tokens.push({ type: "link", value: match[3], href: url });
        } else tokens.push({ type: "code", value: match[5] });
        index = pattern.lastIndex;
    }
    if (index < text.length) tokens.push({ type: "text", value: text.slice(index) });
    return tokens;
}

export function inlineHtml(text, lang) {
    return parseInline(text, lang).map(token => {
        switch (token.type) {
            case "strong": return `<strong>${escapeHtml(token.value)}</strong>`;
            case "em": return `<em>${escapeHtml(token.value)}</em>`;
            case "code": return `<code>${escapeHtml(token.value)}</code>`;
            case "link": return `<a href="${escapeHtml(token.href)}">${escapeHtml(token.value)}</a>`;
            case "anchor": return `<a href="${escapeHtml(token.href)}">${escapeHtml(token.value)}</a>`;
            default: return escapeHtml(token.value);
        }
    }).join("");
}

export function inlinePlain(text, lang) {
    return parseInline(text, lang).map(token => token.value).join("");
}

export function inlineMarkdown(text) {
    return text; // Markdown output keeps the authored markup unchanged.
}

// Visible characters used for translation-parity reporting, ignoring markup.
export function visibleLength(text) {
    return inlinePlain(text, "en").replace(/\s+/g, " ").trim().length;
}
