# Approval checklist

Everything here needs a decision or a confirmation from the owner before a
document can move from draft to in force. It is ordered by what would cause the
most harm if it were wrong, not by how easy it is to answer.

**Current state.** All seven documents are version **0.1**, status **draft**,
with **no effective date**. Nothing is published, nothing replaces a live
policy, and the production build refuses to deploy them until the items below
are cleared and the registry is updated.

**How to read the priorities.**

- **P0 — blocking.** Publishing without this would be inaccurate, unlawful or
  misleading. The build will refuse while it is unresolved.
- **P1 — must decide before launch.** The document can be written either way, but
  the choice has to be made and the text aligned to it.
- **P2 — should confirm.** The text is a reasonable default; confirm it matches
  how the business actually runs.
- **P3 — housekeeping.** No legal consequence, but it should be tidied.

Estimated effort is in brackets. Items marked **[build-enforced]** are already
prevented mechanically; the rest rely on this checklist.

---

## P0 — Blocking

### 1. Business identity details  [build-enforced] (15 minutes)

The documents use three placeholders that must be replaced with verified facts:

| Placeholder | Where it is needed | Why |
| --- | --- | --- |
| `[organisation number]` | Terms of Purchase §16, Privacy Policy §1 | Pre-contract information (DAL 2 kap. 2 §); controller identification (Art. 13(1)(a)) |
| `[VAT registration number]` | Terms of Purchase §4 | Price information for business customers (E-handelslagen 9 §) |
| `[full business address]` | All document footers, Privacy Policy §1 | Controller identification; the address a consumer can serve notice on |

**What to decide.** Supply the three values, or confirm that a sole proprietorship
without VAT registration should instead state that VAT is not charged. Both are
legitimate; only the owner knows which is true.

**What happens when it is done.** Replace the placeholders in
`legal/brand.mjs` (the `pending` object) and in the Swedish and English source
Markdown. Then run `node scripts/build-legal.mjs`: the placeholder warning
disappears and the build will accept a published status.

---

### 2. Online checkout and the withdrawal function  [time-sensitive] (30 minutes)

Since **19 June 2026**, an online interface used to conclude distance contracts
with consumers must offer a withdrawal function during the whole withdrawal
period. If it is missing, the consumer's withdrawal period can extend to a year.

**Current position, verified.** No distance contract is concluded through the
website: orders are confirmed by email or by a written offer. The Refunds &
Cancellation document says exactly that, and commits to building the function
before any online checkout goes live.

**What to decide.**

- **Confirm** that no purchase can currently be completed through a browser
  checkout, payment link embedded in the site, or one-click order.
- **If that changes** — an online checkout, a Stripe/Braintree payment page
  linked from an order form, a "Buy now" button — the withdrawal function must
  exist *before* it goes live. It must be clearly labelled, available throughout
  the period, and produce a durable receipt with a timestamp.
- **Tell me if a payment provider page is already linked from the site.** A hosted
  payment page can count as an online interface. I did not find one in the
  repository, but only the owner can confirm no external link is in use.

**Why it is P0.** A missing function silently extends every consumer's withdrawal
period. That is a substantive consumer-rights failure, not a formatting one.

---

### 3. Independent legal review of the Swedish text (external, 2–5 days)

The Swedish documents were written in Swedish, not machine-translated, and the
English and Swedish versions were checked to carry identical rights. That is not
the same as a legal review.

**What to commission.** A Swedish lawyer with consumer and IT-contract experience
should review, at minimum:

- Terms of Purchase §4 (payment terms) and §6 (acceptance);
- Refunds & Cancellation §3–§5 (withdrawal, the function, partial performance);
- Terms of Service §13 (liability) and Terms of Purchase §14;
- Privacy Policy §11 (transfers) and §12 (retention).

**What it should produce.** A short written confirmation, or a list of changes.
If changes are requested, they go into the Markdown and the version advances.

---

## P1 — Must decide before launch

### 4. Commercial defaults (1 hour)

Four numbers in the documents are **proposed defaults**, not verified practice.
Each one is a business decision:

| Default | Where | Question |
| --- | --- | --- |
| Invoice due **30 days** after the invoice date | Terms of Purchase §4 | Is this how you invoice? If not, what is the real term? |
| Review window of **10 business days** | Terms of Purchase §6 | Is this how you run acceptance? |
| **24 months** retention for correspondence outside a client relationship | Privacy Policy §12 | Is this how you want to keep non-client email? |
| Offer validity **30 days** | Terms of Purchase §2 | Is this how long your quotes should stand? |

If the answer is "it depends on the project", the document already covers that
by saying the offer prevails — but the default should still match your most
common practice, so that the policy is not misleading for a customer who reads
it instead of the offer.

---

### 5. VAT position (15 minutes)

Terms of Purchase §4 says prices are shown including VAT for consumers and that
business prices may exclude VAT. It does not state whether Stilledev is VAT
registered.

**What to decide.** Confirm the registration status. If registered, add the VAT
number (item 1) and state that VAT is charged. If not registered, state that VAT
is not charged, which is itself required information and avoids a customer
assuming otherwise.

---

### 6. Language precedence (15 minutes)

The Legal Center currently takes a neutral position: both language versions carry
the same rights, and a discrepancy is resolved in favour of the reader's
reasonable expectation. It does **not** declare Swedish to prevail.

**What to decide.** Three options, each legitimate:

1. **Swedish prevails** — the conventional choice for a Swedish business. Add a
   clause to the overview and to each document header.
2. **English prevails** — appropriate if most clients are international.
3. **Neutral (current)** — no precedence clause; rely on the equivalence
   statement already in place.

**Why I did not decide it.** A precedence clause changes the legal effect of the
Swedish and English texts relative to each other. That is the owner's call, and
the instructions require approval before it is added.

---

### 7. Third-party licence questions (external, varies)

Recorded in full in [third-party-licenses.md](third-party-licenses.md). The four
that affect what the IP document is allowed to say:

1. **QRious — GPL v3.** Used in the site. Either confirm the use is compatible,
   or replace it. The IP document currently says the status is under review,
   which is honest but not a resolution.
2. **NB Architekt — commercial typeface.** Confirm the licence covers this use
   **and PDF embedding**. Embedding a font in a PDF is a distribution event under
   many font licences. This directly affects whether the PDF exports may be
   distributed.
3. **Audio tracks.** Several files have unverified provenance. Confirm or remove.
4. **The bundled developer portfolio.** Carries a personal/educational licence
   prohibiting commercial use. Confirm it is not part of the service offering,
   or remove it from the production build.

**Why P1.** None of these blocks publishing the *text*, but two of them (the
typeface and QRious) affect whether the site and its PDF exports can be
distributed as they are. The IP document states the position honestly; the
underlying question still needs an answer.

---

### 8. Contact and controller details (30 minutes)

| Item | Current | Question |
| --- | --- | --- |
| Public legal contact | info@stilledev.se | Is this the address that should receive legal inquiries? |
| Privacy contact | info@stilledev.se, subject "Privacy" | Should there be a separate privacy address? |
| DPO | None appointed, stated in Privacy Policy §1 | **Confirm no DPO is required.** On the verified facts none is mandatory; confirm no processing activity has been missed |
| Postal address | Placeholder (item 1) | The address a consumer can serve notice on |
| Phone | Not published | Do you want to publish one? It is not legally required for an online service |

---

## P2 — Should confirm

### 9. Dispute bodies (10 minutes)

The documents name **ARN** and **Konsumentverket**, and explain that ARN's
decision is a recommendation and that filing costs a fee. They do **not** quote
ARN's value thresholds, because ARN changes them.

**Confirm:** that you are willing to be reviewed by ARN. A business that is not
bound by ARN can still be reviewed; ARN's decision is a recommendation either
way. Naming it is the consumer-friendly and conventional choice.

---

### 10. AI provider statements (15 minutes)

Privacy Policy §5 and AI Usage Policy §7 state, attributed to Anthropic, that
inputs are not used for training and that API data is deleted within 30 days.

**Confirm before publishing:** that the current Anthropic terms still say this,
and that no change to the arrangement (a different model, a different provider, a
ZDR addendum) has happened since this draft.

The wording is deliberately "Anthropic states…" rather than "we guarantee…".
**Keep that framing if you edit it** — it is what makes the statement accurate
even if the provider changes its terms.

---

### 11. Storage inventory drift (ongoing)

Cookie Policy §4 lists four storage keys, all verified against the code. Any new
storage, analytics, chat widget or embedded media makes the policy wrong.

**Recommended:** re-run the storage check after any change to
`assets/js/stilledev-preferences.js`, `stilledev-music.js` or `index.html`. A
future improvement is to detect `localStorage`/`sessionStorage`/`document.cookie`
usage in the build and fail when a key appears that the policy does not list.
That check does not exist yet; this checklist item is the manual substitute.

---

### 12. BudAI behaviour review (30 minutes)

The AI Usage Policy describes exactly what `api/conversation.mjs` does: a
550-token cap, a system prompt that forbids inventing prices and clients, a 503
when unconfigured, and a browser-side fallback.

**Confirm:** that the system prompt still reflects how you want BudAI to behave,
and that the fallback answers are current. If the prompt changes materially, the
policy's description of it should follow.

---

## P3 — Housekeeping

### 13. Repository-level copyright inconsistencies (20 minutes)

Two files contradict the required copyright line:

| File | Current | Required |
| --- | --- | --- |
| `README.md` | "© 2026 Oliver Stille" | "© 2026 Stilledev. All rights reserved." |
| `LICENSE` | "Oliver Stille, operating under the name Stilledev" | Should name Stilledev as the licensor, with Oliver Stille as operator |

**Why it matters.** The instruction is that the copyright line applies to site
footers, legal documents, PDFs and proprietary source files. A README and a
LICENSE that say something different are a visible inconsistency in exactly the
files a counterparty or a court would look at.

**Decision needed:** amend both to the Stilledev line, or confirm the current
wording is intentional. I have **not** changed them, because changing a LICENSE
file is a rights decision, not a formatting one.

---

### 14. `stilledev.se` link in the overview (5 minutes)

The overview links to `https://stilledev.se`. Confirm this is the canonical
domain (not `www.`), so that canonical tags, hreflang and the JSON-LD all agree.

---

### 15. Remove the old release PDFs — **done**

`legal/releases/cookies/3d41232cbd68/` and `legal/releases/privacy/9af31a6081d3/`
were PDFs from the previous pipeline, unreferenced by any document. They have
been deleted, along with `scripts/print-legal-pdfs.py`, the Playwright step that
produced them. Nothing to decide.

**Closed.** The build now writes exactly one release directory per document,
named by content hash, and the verifier rejects a release directory the manifest
does not point at.

---

## What is already done, and verified

So that the remaining list can be judged in context:

| Verified | How |
| --- | --- |
| All seven documents exist in English and Swedish | Built and checked |
| Both languages expose identical section anchors | Build refuses a mismatch |
| The Swedish text is Swedish, not machine output | Marker heuristic plus written natively |
| Copyright line on every document, PDF and DOCX | Build and check both enforce it |
| Drafts are visibly marked and never claim to be in force | Check inspects the badge text |
| Production deployment refuses to publish a draft | Simulated; guarded by a regression test |
| Preview deployments are noindexed while drafts exist | Simulated |
| PDFs are tagged, have an outline, carry the identifier | Byte-level inspection |
| PDF and DOCX hashes match `versions.json` | Recomputed |
| No placeholders silently reach a published document | Build-enforced |
| The document set matches the code (no cookies, no analytics, four storage keys) | Source audit |

---

## Suggested order

1. **Item 1** (identity details) — unblocks everything else, 15 minutes.
2. **Item 2** (withdrawal function) — confirm, then close.
3. **Items 4, 5, 6** (commercial defaults, VAT, language) — one sitting.
4. **Item 8** (contact details) — one sitting.
5. **Item 3** (legal review) — send out in parallel; it has the longest lead time.
6. **Item 7** (licences) — in parallel, external.
7. **Items 9–12** — confirm, mostly reading.
8. **Item 13** (copyright inconsistencies) — tidy-up.

When items 1–8 are closed, set `status: "published"`, a real `effectiveDate`,
`version: "1.0"` in `legal/published/registry.json`, run
`node scripts/build-legal.mjs --require-published`, then
`node scripts/check-legal.mjs`. If both pass, the documents are ready to deploy.

---

## Sign-off

| Step | Name | Date |
| --- | --- | --- |
| Documents reviewed by owner | | |
| Business facts confirmed (items 1, 4, 5, 8) | | |
| Withdrawal position confirmed (item 2) | | |
| Swedish text legally reviewed (item 3) | | |
| Licence questions resolved (item 7) | | |
| Approved for publication | | |
