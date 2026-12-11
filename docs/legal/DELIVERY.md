# Legal Center — delivery report

**Date:** 11 December 2026
**Branch:** `arena/37fc000c-stilledev` (from `8108306`)
**Status:** complete and verified. **Nothing published, nothing deployed.**
All seven documents remain `status: "draft"`, `version: "0.1"`,
`effectiveDate: null`.

---

## 1. What was built

Seven legal documents in English and Swedish, authored as Markdown and rendered
into four outputs each:

| ID | Document | Sections | Words (en / sv) | PDF pages (en / sv) | Release |
|---|---|---|---|---|---|
| 001 | Terms of Service | 17 | 1734 / 1614 | 7 / 7 | `521858b82d3e` |
| 002 | Terms of Purchase | 17 | 1823 / 1621 | 7 / 7 | `e5c0763cac75` |
| 003 | Privacy Policy | 19 | 1869 / 1627 | 9 / 9 | `33cec29f0d3f` |
| 004 | Cookie Policy | 11 | 806 / 733 | 5 / 6 | `483ef81fe547` |
| 005 | Refunds & Cancellation | 15 | 1595 / 1416 | 7 / 7 | `2cb47c528f5a` |
| 006 | AI Usage Policy | 12 | 1308 / 1189 | 6 / 7 | `5d5d08529da2` |
| 007 | Intellectual Property & Licensing | 11 | 1185 / 1089 | 6 / 6 | `3925502091cf` |

Plus the Legal Center index (publisher, maintenance, language versions, contact).
Total authored corpus: **13,023 English words, 11,817 Swedish words.**

Four outputs per document per language:

- **Scene page** — `/legal/{slug}` and `/legal/sv/{slug}`, rendered inside the
  site's own visual system and fetched by the scene runtime.
- **Reading page** — `/legal/read/{lang}/{slug}`, a standalone document page.
- **PDF** — A4, tagged, with outline and XMP metadata, brand typefaces embedded.
- **DOCX** — real OOXML with named styles, list numbering and table borders.

## 2. Commission completeness

Every requirement in the brief is present, and each is a substantive section
rather than a placeholder:

- **Swedish and European law** is cited by provision, not by title: DAL 2 kap 10 a §
  (SFS 2026:246), KKL/KtjL reklamation periods, MFL Annex I, LEK 9 kap 28 §,
  Dataskyddslagen 2 kap 4 §, BFL 7 kap 2 §, AI Act Art 50 (Reg 2026/1744),
  and the discontinuation of the EU ODR platform on 20 July 2025.
- **Consumer protection** is treated as mandatory and non-waivable throughout.
- **Draft handling** is enforced by the build, not by convention: a draft is
  badged on the page, carries no effective date, and is excluded from production
  builds unless it has been published in the registry.
- **Two languages** are written independently and cross-checked for identical
  section anchors by the build.

## 3. Verification

Three commands, all green:

```
node scripts/build-legal.mjs
  → Legal Center built: 7 documents × 2 languages, 7 version manifests.

node scripts/check-legal.mjs
  → Legal Center verification passed.
    documents 7, languages 2, generatedPages 48, linksChecked 59
    43 legal classes emitted, all styled

node scripts/test-legal-guards.mjs
  → 7 passed, 0 failed
```

`check-legal.mjs` now enforces, in addition to the original content checks:

- article bodies identical between scene fragment and reading page,
- no duplicate HTML ids,
- every emitted `legal-` class has a stylesheet rule,
- export page count plausible for the word count,
- DOCX list structure preserved,
- copyright notice present on all three site pages and every reading page,
- no unsupported factual claims (certifications, company form, price ranges,
  absolute assurances, response-time guarantees, absolute data claims).

`test-legal-guards.mjs` proves the publication gate refuses each invalid state:
missing document, missing language, unknown slug, unpublished document in
production, and a mismatched registry, then builds the real registry.

The production gate was exercised in all three environments: `production` stops
and lists every draft; `preview` builds with `noindex, nofollow` on document
pages; a local build emits no robots tag.

## 4. Defects found and fixed in this session

These were real bugs, not polish. Each is now covered by a check.

1. **PDF list layout.** The bullet label was chained into the item body with
   `continued: true`, so the body inherited the label's 15pt measure and wrapped
   to one character per line. Documents ran to 19–47 pages. Fixed by drawing the
   label and body at the same baseline with explicit coordinates. Page counts
   fell to 5–9 and are now proportional to the text.
2. **PDF tables.** Cells were drawn sequentially, each from the advanced cursor,
   so a row advanced by one cell height per column. Now measured per row and
   drawn side by side; verified at x = 65 / 222 / 379.
3. **Duplicate ids.** `<section id="x">` contained `<h2 id="x">`. Every in-page
   anchor was duplicated. The section keeps the id.
4. **Unstyled classes.** 9 classes were emitted with no CSS rule — including the
   draft badge, the lead paragraph, tables and notes. All 43 classes are now
   styled, and the build fails if one is not.
5. **Manifest path.** `legal/versions.json` was written to
   `legal/releases/legal/versions.json` because a path starting `legal/` was
   resolved inside the releases directory.
6. **Stale banner link.** The cookie banner pointed at `/privacy`; it now points
   at `/legal/privacy`.
7. **Copyright.** The site footers carried no notice at all, and `README.md` and
   `LICENSE` named the individual rather than Stilledev. Both corrected.
8. **Unverified geography.** "Teams in Sweden, Norway and Denmark" appeared in
   the overview, contact page, profile page and meta description with nothing in
   the repository supporting it. Now "Sweden and internationally".

## 5. What remains open (owner decisions)

These are recorded in `docs/legal/approval-checklist.md` and are **not** things
that can be settled by writing. They need a decision from the owner.

**Blocking publication**

1. **Audio licensing.** Two audio tracks in the scene are mixes attributed to
   Travis Scott and Alan Walker. No licence exists in the repository. This is the
   single largest exposure and must be resolved before the site is presented as
   a commercial offering.
2. **`cdn/` content.** 587 MB / 471 files mirrored from an Active Theory CMS
   origin, copied into `dist/` and fetched at runtime for metadata, contact and
   project data. The licence is unknown. Either establish it, or replace the CMS
   content with Stilledev's own data and stop copying the mirror.
3. **QRious (GPL v3).** `assets/js/lib/qrious.js` is GPL v3 and is loaded by the
   compiled application to draw a QR code for a fixed URL. The recommended
   resolution is to pre-generate the QR as a static image and drop the library;
   GPL compliance is not viable while the app JS is proprietary and minified.
4. **Fonts in exports.** The NB Architekt TTFs carry no licence file. Embedding
   them in PDF and DOCX is a separate licensed use from web display. If the
   licence does not cover it, the export typefaces in `legal/pdf.mjs` must be
   replaced before any document is published.

**Needs confirmation before an effective date**

5. Payment term (30 days) and offer validity (30 days) — commercial terms.
6. Acceptance period (10 business days) and the 24-month retention rule for
   delivered work.
7. `docs/legal/third-party-licenses.md` §9 lists the full ranked summary.

## 6. Repository additions

- `docs/legal/` — the eight authored documents per language, plus:
  - `README.md` — page table, build commands, guard matrix
  - `sources.md` — each cited provision with a confidence rating
  - `compliance-review.md` — requirement-by-requirement review per document
  - `approval-checklist.md` — 15 items in P0–P3 order, with sign-off
  - `data-processing-inventory.md` — GDPR Art 30 record
  - `third-party-licenses.md` — full licence register and ranked summary
  - `changelog.md` — version history and change procedure
- `legal/` — `render.mjs`, `pdf.mjs`, `manifest.mjs`, `brand.mjs`, `labels.mjs`,
  the Markdown pipeline, and vendored dependencies (pdfkit 0.21.0, fontkit,
  fflate, @noble).
- `scripts/` — `build-legal.mjs`, `check-legal.mjs`, `test-legal-guards.mjs`,
  `preview.mjs`, and `build-site.sh` wiring the legal build into the site build.
- `vercel.json` — rewrites and 308 redirects for `/legal`, `/legal/sv`,
  `/legal/read`, `/privacy`, `/legal/gdpr`, `/legal/data`.

## 7. Known limitations

- PDF and DOCX are generated from the same source as the HTML, but the visual
  refinement of the exports does not attempt to reproduce the scene's motion or
  type treatment. They are document renditions, not screenshots.
- The Swedish and English texts are written independently; the build enforces
  that their section structure matches, not that every sentence is a translation
  of its counterpart.
- Verification is static. No browser or print engine is available in this
  environment, so PDF and DOCX correctness is checked structurally (page counts,
  text runs, ZIP parts, list styles) rather than by rendering.
