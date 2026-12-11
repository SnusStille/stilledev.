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
- PDF and DOCX correctness is checked structurally (page counts, text runs, ZIP
  parts, list styles) rather than by rendering, because no print engine is
  available here.
- The page layout *is* checked by rendering: `scripts/test-legal-layout.mjs`
  drives a headless Chromium over the built pages and asserts the columns. On a
  machine without Chromium it reports that it was skipped and the build
  continues, which is what happens in Vercel. Pass `--required` to make a skip
  fail, which is what a CI runner with a browser should do. Until this existed
  the suite could not see a layout fault at all, and one shipped.

## 8. Preview deployment

The branch is deployed to Vercel as a preview, built from git rather than from
uploaded files:

    https://stilledevnew-mld0uy8x4-stilledev.vercel.app

That address is pinned to commit `7b6cf6e`, which includes the column fix. The
branch alias follows later commits on the same branch and is the one to use
after another push:

    https://stilledevnew-git-arena-37fc000c-stilledev-stilledev.vercel.app

The project has SSO protection set to *all except custom domains*, so both
addresses ask the Vercel account for a session before serving anything. That is
a property of the project, not of this build. A visitor without access to the
account sees a login, including anyone you send the link to. To open the preview
yourself, sign in; to share it, either turn SSO protection off for the project
(Project → Settings → Deployment Protection) or promote the branch to a custom
domain, which the rule grants public access.

The preview build runs the same script as production, with `VERCEL_ENV=preview`,
so the drafts are badged and `noindex, nofollow` is emitted. The build log shows
the verifier passing inside Vercel:

    Legal Center verification passed.
      documents 7 · languages 2 · generatedPages 48 · linksChecked 59
      43 legal classes emitted, all styled, no dead rules

## 9. A deployment fault worth recording

The first preview failed, and the reason matters beyond this one deploy.

`legal/pdf.mjs` vendors its dependencies under `legal/vendor/` so the documents
can be rebuilt without an npm install. But `.gitignore` carried the rule
`**/dist/` for build output, and that pattern also matches
`legal/vendor/fontkit/dist/` and `legal/vendor/dfa/dist/`. Both are the compiled
code of vendored libraries, not build output. So git tracked fontkit's licence,
readme and manifest and none of its source, and the build died the moment PDFKit
imported it:

    Cannot find package 'fontkit' imported from legal/vendor/pdfkit/js/pdfkit.node.mjs

Nothing local caught it, because the files were still on disk while git ignored
them. The failure only existed in a fresh clone, which is exactly what CI does.

The rule is now scoped to the directories that really are build output, the
vendored tree is explicitly re-included, and `legal/vendor/node_modules` — the
symlinks PDFKit needs to resolve its own bare imports — is committed. Verified
by cloning the branch into an empty directory and running `sh scripts/build-site.sh`
there; it builds and the verifier passes.
