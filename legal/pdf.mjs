// © 2026 Stilledev. All rights reserved.
// PDF export for the legal documents.
//
// PDFKit is vendored under legal/vendor so the build needs no npm install.
// The output carries a tagged structure tree (Document → H1/H2 → P/L/Table),
// a navigable outline, the document language and title, and XMP metadata with
// the document identifier and version.
//
// It is not certified as PDF/UA. It is structured so that a screen reader can
// navigate headings, paragraphs, lists and tables, and so print and archive
// copies carry the same content as the HTML. Formal accessibility verification
// of the exports is an open item on the approval checklist.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import PDFDocument from "./vendor/pdfkit/js/pdfkit.node.mjs";
import { parseInline } from "./inline.mjs";

const ROOT = new URL("../", import.meta.url);
const FONTS = {
    regular: fileURLToPath(new URL("assets/fonts/NBArchitektStd-Regular-export/NBArchitektStd-Regular.ttf", ROOT)),
    bold: fileURLToPath(new URL("assets/fonts/NBArchitektStd-Bold-export/NBArchitektStd-Bold.ttf", ROOT)),
    light: fileURLToPath(new URL("assets/fonts/NBArchitektStd-Light-export/NBArchitektStd-Light.ttf", ROOT)),
};

const PAGE = { size: "A4", margins: { top: 64, bottom: 66, left: 62, right: 62 } };
// Palette shared with assets/css/stilledev-policy-scene.css.
const INK = "#0b1216";
const BODY = "#35474b";
const MUTED = "#5f777c";
const ACCENT = "#0a6b5e";
const RULE = "#c4c4c4";

// The date an edition was prepared, used for every timestamp the export writes
// so the same content always produces the same bytes.
export const editionDate = meta => meta.reviewDate ?? meta.effectiveDate ?? "1970-01-01";

export function renderPdf({ doc, lang, meta, status, copyright, sections, labels, title, description, contact }) {
    const width = 595.28 - PAGE.margins.left - PAGE.margins.right;

    return new Promise((resolve, reject) => {
        const pdf = new PDFDocument({
            ...PAGE,
            autoFirstPage: true,
            info: {
                Title: title,
                Author: "Stilledev",
                Subject: description,
                Keywords: `${doc.id}, Stilledev, legal, ${meta.version}`,
                Creator: "Stilledev legal build",
                Producer: "Stilledev legal build",
                // Without this PDFKit stamps the current time, so two builds
                // of the same content differ byte for byte.
                CreationDate: new Date(`${editionDate(meta)}T00:00:00Z`),
                ModDate: new Date(`${editionDate(meta)}T00:00:00Z`),
            },
            lang: lang === "sv" ? "sv-SE" : "en-GB",
            pdfVersion: "1.7",
            tagged: true,
            displayTitle: true,
        });
        const chunks = [];
        pdf.on("data", chunk => chunks.push(chunk));
        pdf.on("error", reject);
        pdf.on("end", () => resolve(Buffer.concat(chunks)));

        pdf.registerFont("Regular", FONTS.regular);
        pdf.registerFont("Bold", FONTS.bold);
        pdf.registerFont("Light", FONTS.light);

        const root = pdf.struct("Document", { title, lang: lang === "sv" ? "sv-SE" : "en-GB" });
        pdf.addStructure(root);

        const outline = [];
        const heading = (text, level) => {
            const tag = level === 1 ? "H1" : "H2";
            const node = pdf.struct(tag, { title: text });
            root.add(node);
            const marked = pdf.markStructureContent(tag);
            pdf.font("Bold").fontSize(level === 1 ? 17 : 12.5).fillColor(INK)
                .text(text, { lineGap: 2 });
            pdf.endMarkedContent();
            node.add(marked);
            node.end();
            if (level === 1) outline.push({ title: text, page: pdf.bufferedPageRange().count - 1, y: pdf.y + 20 });
            pdf.moveDown(level === 1 ? 0.75 : 0.5);
            if (level === 1) {
                pdf.moveTo(PAGE.margins.left, pdf.y).lineTo(PAGE.margins.left + width, pdf.y)
                    .lineWidth(0.6).strokeColor(RULE).stroke();
                pdf.moveDown(0.9);
            }
        };

        const runs = (text, base = "Light") => parseInline(text, lang).map(token => {
            switch (token.type) {
                case "strong": return { text: token.value, font: "Bold", size: null };
                case "em": return { text: token.value, font: base, size: null, italic: true };
                case "code": return { text: token.value, font: "Regular", size: 8.6 };
                case "link": return { text: `${token.value} (${token.href})`, font: base, size: null, color: ACCENT };
                case "anchor": return { text: token.value, font: base, size: null, color: ACCENT };
                default: return { text: token.value, font: base, size: null };
            }
        });

        // Rich text runs are laid out in one PDFKit text call per run, chained
        // with `continued`. `width` must be repeated on every call, or PDFKit
        // stops wrapping and emits one glyph per line.
        const writeRuns = (parts, { indent = 0, size = 9.6, gap = 2.7, color = BODY, style = null, x = null, y = null } = {}) => {
            const usable = width - indent;
            if (!parts.length) {
                pdf.font("Light").fontSize(size).fillColor(color)
                    .text("", PAGE.margins.left + indent, y ?? pdf.y, { width: usable, lineGap: gap });
                return;
            }
            // PDFKit requires every call in a continued chain to carry the same
            // width, and the final call must not be continued — otherwise the
            // cursor is left at the start of the last line and the following
            // block overlaps it, pushing the page count up.
            for (const [index, part] of parts.entries()) {
                const last = index === parts.length - 1;
                // `continued: false` is not the same as omitting it: PDFKit
                // takes the "continue" branch and ignores an explicit y. Only
                // set it for runs that really do continue.
                const options = { width: usable, lineGap: gap };
                if (!last) options.continued = true;
                const doc = pdf.font(part.font || style || "Light")
                    .fontSize(part.size ?? size)
                    .fillColor(part.color ?? color);
                // Positional x/y is the only form PDFKit honours once the text
                // cursor has been advanced; `options.x` is ignored when pdf.x
                // is already set, and `indent` must therefore be an explicit
                // starting coordinate rather than a width reduction.
                if (y === null) doc.text(part.text, options);
                else doc.text(part.text, (x ?? PAGE.margins.left) + indent, y, options);
            }
        };

        const paragraph = (text, { indent = 0, size = 9.6, gap = 2.7, after = 0.62, color = BODY } = {}) => {
            const node = pdf.struct("P");
            root.add(node);
            const marked = pdf.markStructureContent("P");
            writeRuns(runs(text), { indent, size, gap, color });
            pdf.endMarkedContent();
            node.add(marked);
            node.end();
            pdf.moveDown(after);
        };

        // ---- Cover ----------------------------------------------------------
        pdf.font("Bold").fontSize(9).fillColor(MUTED).text("STILLEDEV");
        pdf.moveDown(0.3);
        pdf.font("Regular").fontSize(8.4).fillColor(MUTED)
            .text(`${labels.legalDocument}  ·  ${doc.id ?? ""}`.trim());
        pdf.moveDown(1.5);
        pdf.font("Bold").fontSize(28).fillColor(INK).text(title, { lineGap: 3 });
        pdf.moveDown(0.45);
        pdf.font("Light").fontSize(11.5).fillColor(BODY).text(description, { lineGap: 3.4 });
        pdf.moveDown(1.4);

        const facts = [
            [labels.version, meta.version],
            [labels.status, status],
            [labels.updated, meta.reviewDate ?? "—"],
            [labels.effective, meta.effectiveDate ?? labels.noDate],
            [labels.language, lang === "sv" ? "Svenska" : "English"],
        ];
        const top = pdf.y;
        facts.forEach(([label, value], index) => {
            const y = top + index * 15;
            pdf.font("Light").fontSize(8.4).fillColor(MUTED).text(label, PAGE.margins.left, y, { width: 108, lineBreak: false });
            pdf.font("Bold").fontSize(8.4).fillColor(INK).text(value, PAGE.margins.left + 112, y, { width: width - 112, lineBreak: false });
        });
        pdf.y = top + facts.length * 15 + 12;
        pdf.font("Light").fontSize(8.2).fillColor(MUTED).text("stilledev.se  ·  info@stilledev.se");
        pdf.moveDown(0.5);
        pdf.font("Light").fontSize(8.2).fillColor(MUTED).text(copyright);

        // ---- Body -----------------------------------------------------------
        for (const [index, section] of sections.entries()) {
            // Sections flow one after another. A break before a section only
            // happens when there is too little room left for its heading plus
            // the first lines of text.
            if (index > 0) {
                const remaining = pdf.page.height - PAGE.margins.bottom - pdf.y;
                if (remaining < 120) pdf.addPage();
                else pdf.moveDown(0.9);
            }
            heading(section.title, 1);
            for (const block of section.blocks) {
                switch (block.type) {
                    case "p":
                        paragraph(block.text);
                        break;
                    case "note":
                        pdf.font("Light").fontSize(9.2).fillColor(MUTED)
                            .text(block.text, PAGE.margins.left + 12, pdf.y, { width: width - 12, lineGap: 2.4 });
                        pdf.moveDown(0.7);
                        break;
                    case "ul":
                    case "ol": {
                        const list = pdf.struct("L");
                        root.add(list);
                        const gutter = 18;
                        for (const [index, item] of block.items.entries()) {
                            const rowTop = pdf.y;
                            const li = pdf.struct("LI");
                            list.add(li);

                            // Both the label and the body are drawn at the same
                            // baseline with explicit coordinates. Calling
                            // endMarkedContent() in between resets the text
                            // cursor, which is why the two must be positioned
                            // rather than allowed to flow.
                            const label = pdf.struct("Lbl");
                            li.add(label);
                            const labelMark = pdf.markStructureContent("Lbl");
                            pdf.font("Regular").fontSize(9).fillColor(MUTED)
                                .text(block.type === "ol" ? `${index + 1}.` : "–", PAGE.margins.left, rowTop, {
                                    width: gutter, align: "right",
                                });
                            pdf.endMarkedContent();
                            label.add(labelMark);
                            label.end();

                            const body = pdf.struct("LBody");
                            li.add(body);
                            const bodyMark = pdf.markStructureContent("LBody");
                            writeRuns(runs(item), { indent: gutter, size: 9.4, gap: 2.3, x: PAGE.margins.left, y: rowTop });
                            pdf.endMarkedContent();
                            body.add(bodyMark);
                            body.end();
                            li.end();
                            pdf.y = pdf.y + 2.5;
                        }
                        list.end();
                        pdf.moveDown(0.5);
                        break;
                    }
                    case "table": {
                        const columns = block.head ? block.head.length : block.rows[0].length;
                        const column = width / columns;
                        const table = pdf.struct("Table");
                        root.add(table);
                        const rows = [block.head, ...block.rows].filter(Boolean);
                        const measure = text => {
                            // Height a cell needs, measured against the cell width.
                            const saved = pdf.y;
                            pdf.font("Light").fontSize(8.2);
                            const height = pdf.heightOfString(text.replace(/\*\*([^*]+)\*\*/g, "$1"), {
                                width: column - 8, lineGap: 1.8,
                            });
                            pdf.y = saved;
                            return height;
                        };
                        for (const [rowIndex, row] of rows.entries()) {
                            const isHead = rowIndex === 0 && Boolean(block.head);
                            const cells = row.map(cell => cell.replace(/\*\*([^*]+)\*\*/g, "$1"));
                            // One row occupies the height of its tallest cell; every
                            // cell in the row is drawn from the same baseline, so the
                            // cursor advances once per row rather than once per cell.
                            const rowHeight = Math.max(12, ...cells.map(cell => measure(cell)));
                            if (pdf.y + rowHeight + 6 > pdf.page.height - PAGE.margins.bottom) {
                                pdf.addPage();
                            }
                            const rowTop = pdf.y;
                            const tr = pdf.struct("TR");
                            table.add(tr);
                            cells.forEach((cell, cellIndex) => {
                                const td = pdf.struct(isHead ? "TH" : "TD", isHead ? { scope: "Column" } : {});
                                tr.add(td);
                                const mark = pdf.markStructureContent(isHead ? "TH" : "TD");
                                pdf.font(isHead ? "Bold" : "Light").fontSize(8.2)
                                    .fillColor(isHead ? INK : BODY)
                                    .text(cell, PAGE.margins.left + cellIndex * column + 3, rowTop, {
                                        width: column - 8, lineGap: 1.8,
                                    });
                                pdf.endMarkedContent();
                                td.add(mark);
                                td.end();
                            });
                            tr.end();
                            // A hairline under each row, drawn as an artifact.
                            pdf.markContent("Artifact", { type: "Layout" });
                            pdf.moveTo(PAGE.margins.left, rowTop + rowHeight + 2)
                                .lineTo(PAGE.margins.left + width, rowTop + rowHeight + 2)
                                .lineWidth(0.5).strokeColor("#e2e8e8").stroke();
                            pdf.endMarkedContent();
                            pdf.y = rowTop + rowHeight + 6;
                        }
                        table.end();
                        pdf.moveDown(0.7);
                        break;
                    }
                    default:
                        break;
                }
            }
        }

        // ---- Contact + closing ----------------------------------------------
        if (pdf.page.height - PAGE.margins.bottom - pdf.y < 140) pdf.addPage();
        else pdf.moveDown(0.8);
        heading(contact.heading, 1);
        paragraph(contact.text);
        pdf.moveDown(0.7);
        pdf.font("Light").fontSize(8.2).fillColor(MUTED).text(copyright);

        // Outline bookmarks, one per section, so a reader can jump between them.
        outline.forEach((entry, index) => {
            pdf.outline.addItem(entry.title, {
                expanded: false,
                destination: [entry.page, { fit: true }],
                continued: index < outline.length - 1,
            });
        });

        // Page furniture on every sheet, mirroring the print stylesheet: the
        // document identifier on the left, position on the right, ruled off.
        const range = pdf.bufferedPageRange();
        for (let i = 0; i < range.count; i++) {
            pdf.switchToPage(range.start + i);
            const footY = pdf.page.height - 42;
            pdf.markContent("Artifact", { type: "Pagination" });
            pdf.moveTo(PAGE.margins.left, footY - 8)
                .lineTo(PAGE.margins.left + width, footY - 8)
                .lineWidth(0.4).strokeColor("#e2e8e8").stroke();
            // `lineBreak: false` alone is not enough: PDFKit still adds a page
            // when the cursor passes the bottom margin, which left a trailing
            // sheet holding nothing but this footer.
            pdf.font("Light").fontSize(7.4).fillColor(MUTED)
                .text(`${doc.id ?? "Stilledev"}  ·  ${meta.version}`, PAGE.margins.left, footY, {
                    width: width * 0.62, lineBreak: false, height: 12,
                });
            pdf.font("Light").fontSize(7.4).fillColor(MUTED)
                .text(`${i + 1} / ${range.count}`, PAGE.margins.left + width * 0.62, footY, {
                    width: width * 0.38, align: "right", lineBreak: false, height: 12,
                });
            pdf.endMarkedContent();
        }

        pdf.end();
    });
}

// ---------------------------------------------------------------------------
// DOCX export. A minimal but complete WordprocessingML package: document,
// styles, core properties, content types and relationships, zipped with the
// vendored fflate so no external tooling is required.

export async function renderDocx({ doc, lang, meta, status, copyright, sections, title, description, contact, labels }) {
    const { zipSync, strToU8 } = await import("./vendor/fflate/esm/browser.js");
    const escapeXml = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

    const inlineXml = text => parseInline(text, lang).map(token => {
        switch (token.type) {
            case "strong": return `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${escapeXml(token.value)}</w:t></w:r>`;
            case "em": return `<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">${escapeXml(token.value)}</w:t></w:r>`;
            case "code": return `<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${escapeXml(token.value)}</w:t></w:r>`;
            case "link": return `<w:r><w:rPr><w:color w:val="0A6B5E"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${escapeXml(token.value)} (${escapeXml(token.href)})</w:t></w:r>`;
            case "anchor": return `<w:r><w:rPr><w:color w:val="0A6B5E"/></w:rPr><w:t xml:space="preserve">${escapeXml(token.value)}</w:t></w:r>`;
            default: return `<w:r><w:t xml:space="preserve">${escapeXml(token.value)}</w:t></w:r>`;
        }
    }).join("");

    const para = (text, style = "BodyText") =>
        `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${inlineXml(text)}</w:p>`;

    const body = [];
    body.push(`<w:p><w:pPr><w:pStyle w:val="Kicker"/></w:pPr><w:r><w:t>STILLEDEV · ${escapeXml(doc.id ?? "")}</w:t></w:r></w:p>`);
    body.push(`<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r></w:p>`);
    body.push(para(description, "Subtitle"));
    body.push(`<w:p><w:pPr><w:pStyle w:val="Meta"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(labels.version)}: ${escapeXml(meta.version)}   ·   ${escapeXml(labels.status)}: ${escapeXml(status)}   ·   ${escapeXml(labels.updated)}: ${escapeXml(meta.reviewDate ?? "—")}   ·   ${escapeXml(labels.effective)}: ${escapeXml(meta.effectiveDate ?? labels.noDate)}</w:t></w:r></w:p>`);
    body.push(`<w:p><w:pPr><w:pStyle w:val="Meta"/></w:pPr><w:r><w:t>stilledev.se · info@stilledev.se · ${escapeXml(copyright)}</w:t></w:r></w:p>`);

    for (const section of sections) {
        body.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(section.title)}</w:t></w:r></w:p>`);
        for (const block of section.blocks) {
            if (block.type === "p") body.push(para(block.text));
            else if (block.type === "note") body.push(para(block.text, "Note"));
            else if (block.type === "ul" || block.type === "ol") {
                // Ordered items carry their own number in the style; unordered
                // items use the bullet definition from numbering.xml.
                for (const item of block.items) {
                    body.push(`<w:p><w:pPr><w:pStyle w:val="${block.type === "ol" ? "ListNumber" : "ListBullet"}"/></w:pPr>${inlineXml(item)}</w:p>`);
                }
            } else if (block.type === "table") {
                const rows = [block.head, ...block.rows].filter(Boolean);
                body.push(`<w:tbl><w:tblPr><w:tblStyle w:val="LegalTable"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="C2CCCC"/><w:left w:val="single" w:sz="4" w:color="C2CCCC"/><w:bottom w:val="single" w:sz="4" w:color="C2CCCC"/><w:right w:val="single" w:sz="4" w:color="C2CCCC"/><w:insideH w:val="single" w:sz="4" w:color="E2E8E8"/><w:insideV w:val="single" w:sz="4" w:color="E2E8E8"/></w:tblBorders></w:tblPr>${rows.map((row, rowIndex) =>
                    `<w:tr>${row.map(cell => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr><w:p><w:pPr><w:pStyle w:val="${rowIndex === 0 && block.head ? "TableHead" : "TableText"}"/></w:pPr>${inlineXml(cell)}</w:p></w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`);
                body.push(`<w:p><w:pPr><w:pStyle w:val="BodyText"/></w:pPr></w:p>`);
            }
        }
    }
    body.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${escapeXml(contact.heading)}</w:t></w:r></w:p>`);
    body.push(para(contact.text));
    body.push(`<w:p><w:pPr><w:pStyle w:val="Meta"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(copyright)}</w:t></w:r></w:p>`);

    const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;

    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/><w:color w:val="35474B"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:styleId="Kicker"><w:name w:val="Kicker"/><w:rPr><w:sz w:val="17"/><w:color w:val="5F777C"/><w:spacing w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="56"/><w:color w:val="0B1216"/></w:rPr><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:sz w:val="23"/><w:color w:val="35474B"/></w:rPr><w:pPr><w:spacing w:after="240"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="34"/><w:color w:val="0B1216"/></w:rPr><w:pPr><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="BodyText"><w:name w:val="Body Text"/><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Note"/><w:rPr><w:i/><w:sz w:val="19"/><w:color w:val="5F777C"/></w:rPr><w:pPr><w:spacing w:after="120"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Meta"><w:name w:val="Meta"/><w:rPr><w:sz w:val="17"/><w:color w:val="5F777C"/></w:rPr><w:pPr><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListNumber"><w:name w:val="List Number"/><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TableHead"><w:name w:val="Table Head"/><w:rPr><w:b/><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:rPr><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="LegalTable"><w:name w:val="Legal Table"/></w:style>
</w:styles>`;

    const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="–"/><w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="360" w:hanging="180"/></w:pPr></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`;

    // Date the export from the document, not from the clock. A wall-clock
    // stamp made every rebuild produce different bytes for identical content,
    // so the release directory churned in git on every build and the same
    // content never had a stable artefact. The review date is the honest
    // answer to "when was this edition prepared" and it is reproducible.
    const stamp = editionDate(meta);
    const now = `${stamp}T00:00:00Z`;
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${escapeXml(title)}</dc:title>
<dc:subject>${escapeXml(description)}</dc:subject>
<dc:creator>Stilledev</dc:creator>
<cp:lastModifiedBy>Stilledev legal build</cp:lastModifiedBy>
<cp:keywords>${escapeXml(`${doc.id ?? ""} ${meta.version}`)}</cp:keywords>
<dc:language>${lang === "sv" ? "sv-SE" : "en-GB"}</dc:language>
<dc:rights>${escapeXml(copyright)}</dc:rights>
<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;

    const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Stilledev legal build</Application><Company>Stilledev</Company></Properties>`;

    const files = {
        "docProps/core.xml": strToU8(core),
        "docProps/app.xml": strToU8(app),
        "_rels/.rels": strToU8(rels),
        "word/document.xml": strToU8(document),
        "word/styles.xml": strToU8(styles),
        "word/numbering.xml": strToU8(numbering),
        "word/_rels/document.xml.rels": strToU8(docRels),
        "[Content_Types].xml": strToU8(contentTypes),
    };
    // Pin every entry to the document's own date. fflate defaults to the
    // current time, which made two builds of identical content differ byte for
    // byte and left the release directory churning in git.
    const entryDate = new Date(`${stamp}T00:00:00Z`);
    return Buffer.from(zipSync(files, { level: 6, mtime: entryDate }));
}

export { readFileSync as _readFileSync };
