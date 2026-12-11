# Third-party licences and content

Every third-party component and asset that ships with the site, what its licence
says, and whether the current use is cleared. This is the internal register the
Intellectual Property & Licensing document refers to.

**Legend**

| Status | Meaning |
| --- | --- |
| ✅ Cleared | Licence permits the current use; attribution present where required |
| ⚠️ Review | Licence may not permit the current use; decision needed |
| ⛔ Conflict | Licence conflicts with the current use; action required |
| ❓ Unknown | Provenance or licence not established |

**Nothing in this file is public-facing.** The public IP document states the
position that is actually true and safe; this file records the work behind it.

---

## 1. Runtime libraries shipped to the browser

| Component | Version | Licence | Where used | Status |
| --- | --- | --- | --- | --- |
| **QRious** | 4.0.2 | **GPL v3** | `assets/js/lib/qrious.js`; generates the QR code to stilledev.se in the scene | ⛔ **Conflict** |
| **Three.js** | bundled in the scene | MIT | 3D scene | ✅ Cleared |
| **GSAP** | bundled in the scene | "GreenSock standard no-charge licence" | Animation | ⚠️ Review (see §2) |
| App runtime (Hydra/scene framework) | compiled into `app.1780406240914.js` | Not stated in the file | The site's scene framework | ❓ Unknown (see §3) |

### 1.1 QRious — GPL v3

The file header is explicit:

```
/*! QRious v4.0.2 | (C) 2017 Alasdair Mercer | GPL v3 License
Based on jsqrencode | (C) 2010 tz@execpc.com | GPL v3 License
*/

```

It is loaded at runtime by the `QRGen` component in the compiled scene and used
to draw a QR code for `https://stilledev.se/` onto a texture.

**Why this is a conflict.** The GPL v3 requires that if you distribute software
that links with GPL code, the combined work is licensed under the GPL. Shipping
a minified, GPL-licensed library inside a proprietary bundle, without offering
the corresponding source of the combined work under the GPL, is very likely a
licence violation. The whole point of the GPL is that it does not permit this
kind of static bundling into a closed product.

**Options, in order of preference:**

1. **Replace it.** A QR code generator is a small piece of functionality.
   Permissively-licensed alternatives exist (for example `qrcode-generator`,
   MIT; `qrcode` by soldair, MIT; or `qr-creator`, MIT). This removes the problem
   permanently and is a contained change: one component, one texture.
2. **Generate the QR code at build time.** The QR code encodes a fixed URL that
   never changes. It can be produced once, offline, and shipped as a PNG/SVG
   asset. No runtime library is then needed at all, and the resulting image is
   not a derivative of QRious — QR codes are a published standard (ISO/IEC
   18004), not copyrightable subject matter in their output.
3. **Comply with the GPL.** Publish the source of the combined work under the
   GPL. This is incompatible with a proprietary product and is not recommended.

**Recommendation: option 2.** The URL is static. Build-time generation removes
the dependency entirely, which is cleaner than swapping one library for another.
The IP document currently says the status "is being reviewed", which is truthful
and should be replaced with the outcome once resolved.

---

## 2. GSAP

GSAP is published by Webflow under a licence that distinguishes between uses: the
standard "no charge" licence covers most uses, and a paid licence is required for
certain commercial scenarios (historically, uses where the end user is charged,
and products sold to multiple end users).

**Current use:** animation within the Stilledev site itself, not a product sold
to third parties, and not a template redistributed to customers.

**Recommendation:** this is very likely within the no-charge licence, but the
licence terms changed with the Webflow acquisition and should be read against
the current text rather than assumed. Record the version bundled and keep the
licence file with it.

**Where the licence file should be:** `oliver-portfolio/node_modules/gsap/`
contains the package, but no `LICENSE` file was found in it. The licence terms
are in the package metadata and on the GSAP website. **Add a copy of the
applicable licence text to this repository** so the position is documented
without depending on the website.

---

## 3. The compiled scene framework

`assets/js/app.1780406240914.js` (and the `_resonance/` bundle) contains a large
minified framework — the compiler/runtime that produces the scene. The file
carries no licence header.

**What is known:** the site was built with a visual WebGL authoring tool; the
runtime is the tool's exported player. `_resonance/resonance-audio.min.js`
carries an "Active Theory"-attributed provenance that has not been verified.

**Why it matters:** if the runtime is licensed to the author rather than owned
outright, the terms may restrict redistribution, sublicensing or use by third
parties. That affects what the IP document may claim about ownership of "the
website's code".

**Action:** establish the licence under which the runtime may be used and
redistributed. Until then, the IP document's wording — that the site "is owned by
Stilledev or licensed to it" — is the accurate formulation, because it does not
claim outright ownership of every line. **Do not strengthen that sentence.**

---

## 4. Fonts

| Asset | Files | Licence | Status |
| --- | --- | --- | --- |
| NB Architekt Std (Regular, Light, Bold) | `.otf`, `.ttf`, `.woff`, `.woff2` | Commercial typeface; licence not present in the repository | ⚠️ **Review — and it now has a second dimension** |
| **Inter** | `assets/fonts/inter/*.woff2` | **SIL Open Font License 1.1** | ✅ **Cleared — used for body text** |
| Web font fallbacks | — | System fonts | ✅ Cleared |

**Inter was added on 11 December 2026** to carry body text in the Legal Center.
It is self-hosted, the four `.woff2` subsets are unmodified, and the licence
text ships alongside them in `assets/fonts/inter/OFL.txt`. The OFL permits
embedding, so the web reading surface no longer depends on the unresolved
question below. It does **not** settle that question: the PDF and DOCX exports
still embed NB Architekt, and the studio face is still what gives the documents
their identity.

**The outstanding issue.** The legal PDF exports embed a subset of NB Architekt
(`FontFile2` objects in the generated PDFs). Many commercial font licences
permit use on a website but treat **embedding in a document that is distributed
to third parties** as a separate licensed use, or prohibit it outright.

**What to confirm:**

1. That the licence covers web use on stilledev.se at the traffic level the
   licence specifies.
2. That it permits **embedding in PDF and DOCX files that are downloaded by
   third parties**. This is the question the new PDF pipeline raises.
3. Whether a separate embedding or document licence is needed.

**If embedding is not permitted**, the PDF/DOCX renderers can fall back to a
freely licensed typeface for the *exports only*, while the website keeps NB
Architekt. That is a contained change in `legal/pdf.mjs` (the `FONTS` constant)
and in the DOCX style definitions. The site design would be unaffected.

**Note for the public documents:** the IP document describes NB Architekt as a
commercial typeface whose status is recorded in this register. It does not claim
the licence is confirmed. That wording should not be tightened until it is.

---

## 5. Audio

| Asset | Provenance | Status |
| --- | --- | --- |
| `assets/music/` — 8 tracks attributed to "AT" | Attributed to Active Theory; no licence document | ❓ Unknown |
| `Travis Scott` / `Alan Walker` mixes | Commercial recordings | ⛔ **Not licensed** |
| `oliver-*.mp3` | Presumed original or commissioned | ❓ Confirm authorship |

**The commercial mixes are the clearest problem in this repository.** They are
recordings of commercial music. Playing them from a public website requires
licensing from the rights holders (both the composition and the recording), and
none is documented here. This is not a grey area.

**Actions:**

1. **Remove the commercial mixes from the deployed site**, or replace them with
   music that is licensed or original. This is the highest-priority licence item
   because it is unambiguous and because it is publicly visible.
2. Establish the licence or provenance of the "AT" tracks.
3. Confirm the `oliver-*` tracks are original or licensed for this use.

**How the public documents handle this:** the IP document says the provenance and
licence status of each track is recorded in this register, and that tracks whose
status is unconfirmed are **not represented as licensed to third parties**. It
does not claim the audio is cleared. That is the honest position.

---

## 6. The bundled developer portfolio

`oliver-portfolio/` is a Vue 3 / TypeScript / Three.js project carrying a licence
that permits **personal and educational use only** and prohibits commercial use
(David Heckhoff). Attribution appears at `oliver-portfolio/index.html:25`.

It is built into `dist/oliver-profile/` by `scripts/build-site.sh` and is served
as part of the site.

**The question.** If this builds into a commercially operated site, the
personal/educational licence does not cover that use. Two readings are possible:

- The portfolio is a demonstration of the developer's own work, not a commercial
  offering of Stilledev, in which case the argument is that it is not "commercial
  use" of the template — but that is an argument, not a clearance.
- It ships in the production bundle, which is distribution.

**Actions:**

1. **Confirm whether this should ship in the production build at all.** If it is
   a personal showcase, it can be deployed under a personal context. If it is
   part of the commercial site, the licence does not cover it.
2. Either obtain a commercial licence, replace the template, or remove it from
   the production build.

**How the public documents handle this:** the IP document states that the
portfolio carries its own licence (personal and educational), that it is not part
of the Stilledev service offering, and that Stilledev does not relicense it.
**Confirm that the second clause is true** — that is the sentence the licence
argument rests on.

---

## 7. The `cdn/` mirror — CMS content and media

This is more serious than a folder of reference libraries, and it needs to be
stated plainly.

`cdn/` is **587 MB / 471 files** mirrored from
`storage.googleapis.com/activetheory-v6.appspot.com` — the Active Theory content
bucket — plus a `www.googletagmanager.com` directory. `scripts/build-site.sh`
copies it into `dist/`, so it is served in production.

**The app actively fetches it at runtime.** In the compiled scene:

```js
const data = await get(`/cdn/storage.googleapis.com/activetheory-v6.appspot.com/cms/${key}-${dataVersion}.json`)
```

with `key` iterating over `metadata`, `contact` and `projects`, plus media
referenced from that CMS data (`media/*.jpg`, `media/*.mp4`). `window.CMS_DATA`
can override the pages, but nothing in `index.html` sets it beyond
`window._CMS_ = "%CMS%"`, which is the template placeholder.

**So the site is serving another studio's project records, copy and video
assets.** That is third-party creative content, not a utility library.

**What this means:**

1. **The CMS content** (project titles, descriptions, credits) is another
   studio's editorial material. Serving it on stilledev.se presents it as part
   of this portfolio.
2. **The media** (`*.jpg`, `*.mp4` under `media/`) is another studio's
   audiovisual work. It is almost certainly not licensed for redistribution from
   a different brand's website.
3. **`www.googletagmanager.com`** in the mirror is a Google Tag Manager endpoint
   copy. It is *served* from the mirror, but nothing in the shipped HTML loads
   GTM, so it is not a live tag — it is dead weight with a third party's terms
   attached.

**Actions, in order:**

1. **Establish whether Stilledev has a licence to use the Active Theory CMS
   content and media.** If the scene was built on their template under a licence
   that permits derived work, the licence governs whether the original content
   may ship. If not, this is an IP problem substantially larger than the QRious
   one.
2. **Replace the CMS content** with Stilledev's own project data and media. The
   app already reads `window.CMS_DATA`, so the pages can be supplied locally
   without changing the mechanics.
3. **Remove the `googletagmanager.com` directory** from the mirror regardless,
   unless something is shown to request it.
4. **Stop copying `cdn/` into `dist/`** once the data is local, which also
   removes ~587 MB from every deploy.

**Why the public IP document does not mention Active Theory:** naming a third
party in a public policy is a factual assertion about a licensing relationship
that has not been established. The IP document says instead that third-party
components and content are used under their own licences and that provenance is
recorded internally. That is accurate. **It should not be expanded until item 1
is answered** — but the underlying question is the most significant IP item in
this review.

**Correction to an earlier assumption:** `cdn/` was initially treated as inert
reference material. Reading the compiled app shows it is fetched at runtime. The
distinction matters, and this section supersedes that assumption.

`decompiled-source/` remains reference only — it is **not** copied into `dist/`.

## 8. Attributions required in the product

Where a licence requires attribution in the interface or the files, this is
where it should appear.

| Component | Attribution required | Where it should appear | Present? |
| --- | --- | --- | --- |
| Three.js | MIT — licence text with the distribution | A licences file or a credits page | No |
| QRious | GPL v3 — full licence text with the distribution | Should not ship; see §1.1 | No |
| GSAP | No-charge licence — retain notices | A licences file | No |
| NB Architekt | Per its licence | A licences file | No |
| The scene runtime | Per its licence | A licences file | No |

**Recommendation:** add a single `assets/legal/third-party-notices.txt` (or a
credits page linked from the Legal Center) that carries every licence text the
distribution requires. The build could copy it into `dist/` automatically. This
is checklist item 7 in
[approval-checklist.md](approval-checklist.md), and it is a prerequisite for
shipping a product that contains MIT, Apache and GPL components.

**The copyright line is not a substitute for these notices.** The instruction is
explicit that third-party notices must be preserved; a single Stilledev
copyright line does not discharge an MIT or GPL attribution duty.

---

## 9. Summary for the owner

Ordered by what would cause the most trouble:

| # | Issue | Severity | Effort |
| --- | --- | --- | --- |
| 1 | Active Theory CMS content and media served as this site's portfolio | ⛔ **Largest item** | Establish licence or replace the content — days |
| 2 | Commercial music mixes on a public site | ⛔ Legal exposure | Remove or license — hours |
| 3 | QRious GPL v3 in a proprietary bundle | ⛔ Licence violation | Replace or pre-generate — hours |
| 4 | Font embedding in distributed PDFs | ⚠️ May breach the typeface licence | Confirm or switch export font — hours |
| 5 | Portfolio template's non-commercial licence in a commercial build | ⚠️ Unclear | Confirm context or obtain licence |
| 6 | Third-party notices not present in the product | ⚠️ Breaches MIT/GPL attribution | Add a notices file — hours |
| 7 | Scene runtime licence unknown | ❓ Ownership claim at risk | Establish provenance |
| 8 | GSAP licence text not in the repository | Low | Add the text |

None of these blocks publishing the legal *text*. Items 1–3 block shipping the
*product* with a clean conscience, and item 4 blocks distributing the PDFs if the
font licence does not permit embedding.

**Item 1 is not a paperwork problem.** It is the difference between a portfolio
that shows Stilledev's work and one that shows somebody else's.

The public IP document is written to be accurate and cautious about each of
these. It should stay that way until the underlying questions are answered.
