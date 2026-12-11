# Changelog

Version history for the legal documents. The version shown on each published
document is the one recorded in `legal/published/registry.json`; this file
records what changed and why.

Versions follow a simple rule:

- **0.x** — a draft. Not in force. May change substantially.
- **1.0** — first approved and published version.
- **1.x** — an approved revision. A change that affects rights gets a new minor
  version and a new effective date.
- A change that only fixes a typo or a broken link does not need a new version,
  but should still be noted here.

---

## Unreleased — waiting on owner approval

The whole framework is at **0.1**, **draft**, **no effective date**. It replaces
the previous `legal/documents.mjs` stub set. Nothing here is in force.

### 2026-12-11 — Reading experience

The Legal Center was correct but read like a form. This pass rebuilt the reading
surface and tightened the verification around it.

- **Typography.** Body copy moved from the system UI face at 16px/1.65 to
  self-hosted Inter at 17px/1.72, with the studio face kept for headings and
  labels. Inter is OFL 1.1 and the licence ships with it in
  `assets/fonts/inter/`, which closes the body-text licensing question; the PDF
  and DOCX exports continue to use the studio face.
- **Measure and rhythm.** Prose is capped at 68ch with a single vertical
  rhythm; the previous build let paragraphs run to 67ch with no rhythm value.
- **A real document header.** Status is now a pill rather than a coloured dot,
  the metadata is a definition grid rather than a flex row, and the primary
  action (download PDF) is visually distinct from the secondary ones.
- **Table of contents.** Two-column, numbered, collapsible, and it marks the
  section currently in view. Previously it was a plain `<ol>` that did not
  track position.
- **Reading controls.** Paper/ink theme and three text sizes, both session-only
  and deliberately not persisted: the Cookie Policy lists every storage key the
  site may write, and adding a fifth would have made a published document
  wrong. Both controls rebuild correctly when the scene swaps documents.
- **Progress bar.** A thin indicator attached to whichever container scrolls,
  so it behaves identically in the scene overlay and on a reading page.
- **Print.** Page furniture added: the document identifier bottom-left, page
  numbers bottom-right, tables repeat their header, and external link targets
  are printed after the link text. The generated PDFs now use the same footer.
- **Palette.** The stylesheet, the PDF renderer and the DOCX styles had drifted
  into three different accent greens. They now share one palette, and the
  verifier fails if they diverge.
- **Duplicate numbering.** Section headings were rendered with a generated
  number in front of the number the author had already written, and the
  generated one was off by one. Removed; the authored numbering is used.

What the verifier now enforces, in addition to what it checked before:

- every emitted `legal-` class has a rule, and every rule matches a class that
  is actually rendered (a small, explicit list of renderer-state classes is
  allowed, each with a stated reason);
- colour contrast of body, heading, muted and link text against both the dark
  and the paper surface reads the tokens out of the stylesheet and fails below
  WCAG AA;
- the brand accent is identical in the stylesheet, the PDF and the DOCX;
- no PDF ends on a page containing only the footer;
- exactly one release directory per document, named by content hash;
- one `h1`, labelled landmarks, named controls, `alt` on every image and no
  skipped heading levels on every rendered page;
- the reading scripts avoid storage, listen for the scene's content-swap event,
  and mount into the hooks the stylesheet defines.

### 2026-12-11 — Layout fault, and how it was found

The page shipped with the document navigation and the document in each other's
place: the nav filled the wide column, and the document was a narrow strip
wrapped underneath it.

The cause was the reading progress bar. It was appended to `.legal-layout`,
which is a two-column grid, so it became the first grid item and took the first
cell. The sidebar moved into the article's column and the article, with nowhere
left on the row, wrapped to a second row at a quarter of the width. Every
stylesheet and every page was individually correct; only the rendered result
was wrong, which is why the whole suite passed.

The bar is now attached to the document column, and stays a child of the scene
reader when the overlay is the scrolling container.

Two things came out of it:

- **A rendered-layout test.** `scripts/test-legal-layout.mjs` drives a headless
  Chromium over the built pages and asserts the geometry a person would check:
  the sidebar is left of the article, both start on the same row, the article is
  the wider column, `.legal-layout` contains exactly those two items, prose stays
  within a readable measure, and on a phone the sidebar is gone and the mobile
  navigation appears. It also covers a reading page. It skips cleanly where no
  Chromium is available, and is wired into `build-site.sh`.
- **A source-level guard.** The checker now fails if either runtime script
  reaches for `.parentElement` or names `.legal-layout`, because that is the
  mistake that caused this.

Two clarification changes went in with the fix, because two columns of links
with no labels was the deeper problem:

- The document list is labelled **Documents** / **Dokument**.
- The contents list gained a tinted plane so it reads as a component belonging
  to the document rather than a second navigation column.

### 2026-12-11 — Reproducible exports

Rebuilding an unchanged document produced a different file every time. PDFKit
and the ZIP writer both stamp the current time into what they write, so the PDF
carried a fresh `/CreationDate` and every DOCX entry carried a fresh modified
time. The visual result was identical and the bytes were not.

That defeated the point of naming the release directory after a content hash:
the same content kept producing new artefacts, all 28 export files showed as
modified after every build, and no one could tell a real document change from
the clock moving.

Both writers now take their timestamp from the document's own review date, via
one `editionDate()` helper. A rebuild is byte-identical, and a guard test
rebuilds and compares all 28 files to prove it.

### 2026-12-11 — Publication fixes

Changes made while preparing the framework for owner review. None of them change
a legal position; they fix how the pages render, export and are attributed.

- **Exports.** Fixed two layout defects in the PDF renderer. A list label was
  chained into the item body, which narrowed the measure to the label column and
  produced one character per line; table cells were drawn sequentially instead
  of side by side, so each row advanced the cursor by one cell height per column.
  Both inflated the page counts by roughly five times. A4 page counts are now
  proportional to the text (147–260 words per page).
- **Duplicate anchors.** The `<section>` and its `<h2>` carried the same `id`,
  so every in-page anchor was duplicated. The section keeps the id; the heading
  does not repeat it.
- **Style coverage.** Added rules for the classes the Markdown pipeline emits but
  the stylesheet did not define: the draft status badge, the lead paragraph,
  lists, tables, notes, inline code, the document identifier and the section
  number. The build now fails if any `legal-` class is rendered without a rule.
- **Copyright.** Added the required notice to the site footer on every page and
  to the profile footer, and corrected the holder name in `README.md` and
  `LICENSE` from the individual to Stilledev.
- **Stale link.** The cookie banner linked to `/privacy`; it now links to
  `/legal/privacy`, matching the 308 redirect already in `vercel.json`.
- **Geography.** Removed the claim that work is delivered "for teams in Sweden,
  Norway and Denmark" from the overview and the contact pages. Nothing in the
  repository supported the country list, and the legal text now says Sweden and
  internationally instead.
- **Build path.** `legal/versions.json` was being written to
  `legal/releases/legal/versions.json` because a path beginning `legal/` was
  resolved inside the releases directory. It is now written to
  `legal/releases/versions.json` and copied to `dist/legal/versions.json`.
- **Verification.** `scripts/check-legal.mjs` now also checks export page counts
  against word counts, DOCX list structure, unique ids, stylesheet coverage,
  presence of the copyright notice, and a list of factual claims that must not
  appear in a draft.

### 2026-12-11 — Full framework, version 0.1

**Structure**

- Replaced the hand-written document stubs with one authoritative Markdown
  source per document per language. Site pages, reading pages, PDFs and DOCX
  files are all rendered from that source, so they cannot diverge.
- Seven documents in English and Swedish, with identical section anchors
  enforced by the build:
  - STD-LEGAL-001 Terms of Service / Användarvillkor (17 sections)
  - STD-LEGAL-002 Terms of Purchase / Köpvillkor (17 sections)
  - STD-LEGAL-003 Privacy Policy / Integritetspolicy (19 sections)
  - STD-LEGAL-004 Cookie Policy / Cookiepolicy (11 sections)
  - STD-LEGAL-005 Refunds & Cancellation / Ångerrätt och avbokning (15 sections)
  - STD-LEGAL-006 AI Usage Policy / Policy för AI-användning (12 sections)
  - STD-LEGAL-007 Intellectual Property & Licensing / Immateriella rättigheter
    och licensiering (11 sections)
- Added the Legal Center index content (publisher, maintenance, language
  versions, legal inquiries).

**Content decisions worth recording**

- **No cookies, stated as fact.** Verified that the site sets no cookies and
  loads no third-party scripts, and that it writes four browser-storage keys.
  The Cookie Policy lists exactly those four and states the absence of cookies
  plainly, rather than hedging.
- **The withdrawal function.** Since 19 June 2026 (DAL 2 kap. 10 a §) an online
  interface used to conclude distance contracts must offer a withdrawal
  function. No distance contract is currently concluded through this site, so
  the duty does not bite. The Refunds document says so and commits to building
  the function before any checkout goes live. **This is the most time-sensitive
  statement in the set.**
- **Withdrawal exceptions are stated precisely**, and the document says that
  custom, digital or fast delivery does not by itself remove the right.
- **AI Act dates** are given as they stand after Regulation (EU) 2026/1744:
  Art. 50 since 2 August 2026, GPAI since 2 August 2025, Annex III to December
  2027, Annex I to August 2028.
- **Anthropic commitments are attributed, not adopted.** The policies say
  "Anthropic states…" and note that provider terms may change. They do not
  present a provider's practices as Stilledev's guarantee.
- **Swedish text written natively.** It is not a sentence-by-sentence
  translation. Section anchors match the English exactly, and material
  differences were checked document by document; none were found.
- **The wordmark is translated** ("Legal." → "Juridik.") with the strapline
  carrying the same idea, rather than leaving an English fragment in the Swedish
  interface.
- **The ODR platform is not cited** as a live route. It was discontinued on
  20 July 2025.
- **No invented facts.** No organisation number, VAT number, postal address,
  phone number, DPO, certification, price, deadline or guarantee appears as if
  verified. Where a value is needed and not known, it is a bracketed placeholder
  and a checklist item.

**Publication controls**

- The build refuses to render a document as in force unless the registry says
  `published`, carries a real `effectiveDate` and a version of at least `1.0`.
- The build refuses to publish a document while a `[placeholder]` remains.
- A **production** deployment (`VERCEL_ENV=production`) stops if any document is
  not published.
- A **preview** deployment may show drafts, but every legal page is
  `noindex, nofollow` while drafts exist.
- `scripts/test-legal-guards.mjs` proves each refusal still happens.

**Exports**

- PDF: PDF 1.7, tagged structure tree, outline, document language, XMP metadata
  with the identifier and version, embedded subset of the brand typeface.
- DOCX: a complete WordprocessingML package with styles, numbered lists, tables
  and document properties.
- Both are generated per language and per version, and their SHA-256 hashes are
  recorded in `legal/versions.json`.

**Known limitations recorded at 0.1**

- The PDFs make no claim of PDF/UA conformance; formal accessibility
  verification of the exports is outstanding.
- The typeface's licence may not permit embedding in distributed PDFs. See
  [third-party-licenses.md](third-party-licenses.md) §4.
- Several third-party licence questions are open, including a GPL component and
  a mirrored content library. See §1 and §7 of the same file.

### Not yet done

- Owner approval of the commercial defaults (payment terms, acceptance window,
  retention period).
- Business identity details.
- Independent Swedish legal review.
- Language-precedence decision.
- Resolution of the third-party licence items.

---

## Previous pipeline — before 0.1

The documents this replaces were maintained as JavaScript data structures in
`legal/documents.mjs`, with PDFs produced by a Playwright/Chromium print step
(`scripts/print-legal-pdfs.py`). Only the privacy and cookie documents had
release PDFs (`legal/releases/privacy/9af31a6081d3/`,
`legal/releases/cookies/3d41232cbd68/`); the others had none, and the build
failed if a PDF was missing.

That pipeline is retired, and the script has been deleted so it cannot be run by
mistake. The two old release directories
(`legal/releases/privacy/9af31a6081d3/` and
`legal/releases/cookies/3d41232cbd68/`) were removed once nothing referenced
them; every current document is built by `scripts/build-legal.mjs`. Checklist
item 15 is therefore closed. Versions published from here on are kept under
`legal/releases/<slug>/<content-hash>/`, which is what the manifest points at.

---

## How to record a change

1. Edit the Markdown in `docs/legal/en/` and `docs/legal/sv/`, keeping the
   `<!-- id: -->` anchors identical in both.
2. Run `node scripts/build-legal.mjs` and `node scripts/check-legal.mjs`.
3. Add an entry below the current version heading describing **what changed and
   why**, not just which words moved.
4. If the change affects rights, raise the version in
   `legal/published/registry.json` and set a new `effectiveDate`.
5. If the document is already published and the change is material, announce it
   on the website before the effective date, as the Terms of Service commit to
   doing.
