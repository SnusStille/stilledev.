# Legal Center — documentation

This directory holds everything behind the public Legal Center: the authored
text, the research notes, the compliance review, the approval checklist and the
internal registers. The public pages are generated from the Markdown here; this
directory is where the reasoning lives.

If you are the owner and you only read one file, read
[approval-checklist.md](approval-checklist.md). It lists, in priority order,
what must be decided and confirmed before any document can be published.

## What the Legal Center contains

| Page | Slug | Identifier | Subject |
| --- | --- | --- | --- |
| Legal (index) | `/legal` | — | What the Legal Center is, who publishes it, how it is maintained |
| Terms of Service | `/legal/terms` | STD-LEGAL-001 | Use of the website and general terms |
| Terms of Purchase | `/legal/purchase` | STD-LEGAL-002 | Orders, projects, prices, delivery, defects |
| Privacy Policy | `/legal/privacy` | STD-LEGAL-003 | Personal data processing |
| Cookie Policy | `/legal/cookies` | STD-LEGAL-004 | Cookies and browser storage |
| Refunds & Cancellation | `/legal/refunds` | STD-LEGAL-005 | Withdrawal, cancellation, refunds |
| AI Usage Policy | `/legal/ai` | STD-LEGAL-006 | AI use, BudAI, AI Act duties |
| Intellectual Property & Licensing | `/legal/licensing` | STD-LEGAL-007 | Ownership, licensing, third-party notices |

Every page exists in English (`/legal/<slug>`) and Swedish (`/legal/sv/<slug>`),
plus a reading version (`/legal/read/<slug>`), a PDF and a DOCX.

## How the content is built

```
docs/legal/en/*.md ─┐
docs/legal/sv/*.md ─┴─► legal/source.mjs ─► legal/render.mjs ─┬─► dist/_legal/scene/     (site page)
                                                              ├─► dist/_legal/read/      (reading + print page)
                                                              ├─► dist/_legal/content/   (fragment for the scene)
                                                              └─► legal/releases/        (PDF and DOCX)

legal/published/registry.json ─► lifecycle state, version, dates
legal/manifest.mjs            ─► slugs, identifiers, titles, descriptions
legal/brand.mjs               ─► name, place, contact, copyright line
legal/labels.mjs              ─► interface copy in both languages
```

The Markdown is the only copy of the text. The site page, the reading page, the
PDF and the DOCX are all rendered from it, so they cannot drift apart.

### Markdown dialect

Deliberately small, so every renderer behaves the same:

```markdown
# Document title            (from the manifest; ignored in the body)

<!-- id: stable-anchor -->
## 1. Section heading

Paragraph with **bold**, *italic*, [a link](https://example.com) and `code`.

- bullet
- bullet

1. numbered
2. numbered

> A note rendered as a quiet paragraph.

| Term | Meaning |
| --- | --- |
| header row is detected by the --- line | like this |
```

The `<!-- id: -->` line is required above every `##` heading. It is the anchor
used by links, the table of contents and the printed PDF outline. Anchors must
be identical in English and Swedish; the build refuses to run otherwise.

Text before the first heading becomes the untitled lead paragraph ("preamble").

### Build commands

```sh
node scripts/build-legal.mjs            # build for local review (drafts allowed)
node scripts/build-legal.mjs --require-published   # what a production deploy requires
node scripts/check-legal.mjs            # verify the generated output
node scripts/test-legal-guards.mjs      # prove the publication guards still work
node scripts/preview.mjs 8080           # serve dist/ with the Vercel routing rules
```

## Publication guard

A document is only rendered as being in force when
`legal/published/registry.json` says `"status": "published"` **and** carries a
real `effectiveDate` and a version of at least `1.0`. Anything else is rendered
with an explicit draft badge, and deployments behave as follows:

| Environment | Drafts | Search engines |
| --- | --- | --- |
| Local / CI (`VERCEL_ENV` unset) | allowed, badged | not affected |
| Vercel preview (`VERCEL_ENV=preview`) | allowed, badged | `noindex, nofollow` |
| Vercel production (`VERCEL_ENV=production`) | **build stops** | — |

`node scripts/test-legal-guards.mjs` asserts that each of these refusals still
happens, so the gate cannot be removed by accident.

## Files in this directory

| File | Purpose |
| --- | --- |
| [README.md](README.md) | This file |
| [sources.md](sources.md) | The legal sources relied on, with what each one establishes |
| [compliance-review.md](compliance-review.md) | Document-by-document assessment against the applicable rules |
| [approval-checklist.md](approval-checklist.md) | What the owner must decide or confirm, in priority order |
| [data-processing-inventory.md](data-processing-inventory.md) | Every personal data flow, processor and retention period |
| [third-party-licenses.md](third-party-licenses.md) | Every third-party component and its licence status |
| [changelog.md](changelog.md) | Version history of the documents |
| `en/`, `sv/` | The authored documents |

## Principles the text follows

1. **Describe what is true today.** Planned features are named as planned.
2. **Invent nothing.** No prices, deadlines, company identifiers, certifications
   or guarantees that the repository does not verify.
3. **Never weaken statutory rights.** Every limitation is expressed to yield to
   mandatory consumer law.
4. **Say when something is uncertain.** Provider commitments are attributed to
   the provider; our own assessments are labelled as assessments.
5. **Write both languages independently.** The Swedish text is written in
   Swedish, not translated sentence by sentence. Material differences are logged
   in [compliance-review.md](compliance-review.md).

## Contact

Public contact for legal matters: **info@stilledev.se**, subject "Legal
inquiries". Website: <https://stilledev.se>.
