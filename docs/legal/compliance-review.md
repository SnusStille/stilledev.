# Compliance review

A document-by-document assessment: what each document is required to say, what
it actually says, and where the remaining risk is. This is the working record
behind the approval checklist.

**Reading this file.** "Requirement" means a rule identified in
[sources.md](sources.md) that applies to Stilledev as verified. "Status" is one
of:

- **Covered** — the requirement is addressed in the text.
- **Covered conditionally** — addressed, but the full answer depends on a fact
  only the owner can confirm.
- **Open** — a decision or fact is needed before publication.

**Scope discipline.** Only rules that genuinely apply are cited. Where a law was
considered and found not to apply, that is recorded in §10 so the reasoning is
visible and does not have to be repeated.

---

## 1. Terms of Service — STD-LEGAL-001

| Requirement | Where | Status |
| --- | --- | --- |
| Identify the trader (E-handelslagen 8 §) | §1, §16, footer | Covered |
| Pre-contract information for consumers (DAL 2 kap. 2 §) | Delegated to Terms of Purchase §3 | Covered conditionally — depends on the order flow |
| Terms storable and accessible (E-handelslagen 13 §) | PDF/DOCX download, reading page, print | Covered |
| No term worse than mandatory law (KtjL 3 §, Avtalslagen 36 §) | §12, §13, §14 | Covered |
| Consumer dispute route (ARN, Konsumentverket) | §15 | Covered |
| No stale ODR reference | §15 states the platform was discontinued 20 July 2025 | Covered |
| Liability limits that survive 36 § | §13 limits indirect loss only; consumer liability follows mandatory law | Covered |
| Acceptable use | §5 | Covered |
| Confidentiality | §8 | Covered |
| Changes to terms, versioning | §10 | Covered |

**Residual risk.** The liability cap for business customers is expressed as the
fees paid in the previous twelve months, and it yields to mandatory law. Whether
that cap is enforceable against a particular business customer depends on the
contract; a signed agreement should carry its own liability clause. **Recommend a
lawyer check the cap wording against the intended contract template.**

---

## 2. Terms of Purchase — STD-LEGAL-002

| Requirement | Where | Status |
| --- | --- | --- |
| How a contract is formed (Avtalslagen) | §3 | Covered |
| Pre-contract information, including withdrawal (DAL 2 kap. 2 §) | §3 | Covered |
| Total price including tax for consumers (E-handelslagen 9 §) | §4 | Covered |
| Payment terms | §4 — 30 days if nothing else is agreed | **Open** — confirm this default matches actual practice |
| Late payment interest and reminder fees | §4 — statutory amounts only | Covered |
| Delivery and timelines are estimates unless agreed | §5 | Covered |
| Review and acceptance | §6 | Covered — confirm the 10-business-day default |
| Client obligations and third-party material | §7 | Covered |
| Change control | §8 | Covered |
| Defects and remedies (KKL, KtjL) | §9 | Covered |
| Withdrawal (DAL) | §10 delegates to Refunds & Cancellation | Covered |
| Ownership on payment | §11 delegates to IP document | Covered conditionally — depends on the contract template |
| Third-party services and open source | §12 | Covered |
| Force majeure | §13 | Covered |
| Liability | §14 | Covered |
| Disputes, ARN, applicable law | §15 | Covered |

**Residual risk.** §4's 30-day default payment term and §6's 10-business-day
acceptance window are **proposed defaults, not verified practice**. If the owner
invoices on different terms, the document must change to match, or the default
must be expressly overridable in the offer. This is item 4 on the checklist.

---

## 3. Privacy Policy — STD-LEGAL-003

| Requirement | Where | Status |
| --- | --- | --- |
| Identity and contact of the controller (Art. 13(1)(a)) | §1 | Covered conditionally — name and email verified; **postal address is a placeholder** |
| Purposes and legal bases (Art. 13(1)(c), Art. 6) | §3–§9, each with a basis | Covered |
| Categories of personal data | §3–§9 | Covered |
| Recipients (Art. 13(1)(e)) | §10 | Covered |
| Transfers and safeguards (Art. 13(1)(f), Art. 44–49) | §11 | Covered conditionally — depends on current provider DPAs |
| Retention (Art. 13(2)(a)) | §12 plus the inventory | Covered conditionally — **24 months for correspondence is a proposed default** |
| Rights (Art. 12–22) | §13 | Covered |
| Right to complain to a supervisory authority (Art. 13(2)(d)) | §14, with IMY's full details | Covered |
| Security (Art. 32) | §15 | Covered — describes measures, makes no guarantee |
| Children (Dataskyddslagen 2 kap. 4 §) | §16 — 13 years, named as Swedish law | Covered |
| Automated decision-making (Art. 13(2)(f), Art. 22) | §13 — states the right not to be subject to solely automated decisions | Covered |
| AI processing disclosed | §5, §9 | Covered |
| DPO | §1 — states none is appointed | Covered conditionally — **confirm this is accurate** |

**Verified against the code, not assumed:**

- The site sets **no cookies** and loads **no third-party scripts**
  (`document.cookie` occurs zero times outside vendored code; no external
  `<script src>` in `index.html`).
- `localStorage` holds exactly one key, `stilledev.preferences`, with a 180-day
  expiry enforced in `assets/js/stilledev-preferences.js`.
- `sessionStorage` holds `stilledev.session-muted`, `stilledev.music-position:*`
  and `stilledev.music-handoff`, all tab-scoped.
- `api/conversation.mjs` rate-limits on `sha256(ip)` held in an in-process `Map`,
  not persisted, and forwards the message to Anthropic with a 550-token cap.
- Resend delivers the private message to `info@stilledev.se`; if
  `RESEND_API_KEY` or `CONTACT_FROM_EMAIL` is unset the endpoint returns 503
  rather than queueing anything.

**Residual risk.** Two statements depend on third parties and should be
re-checked at publication: the Anthropic retention claim (attributed to
Anthropic, in its terms) and the Vercel/Resend transfer mechanisms. If either
provider changes its terms, §5 or §11 must be updated. The policy already says
the provider commitments may change; that caveat should not be removed.

---

## 4. Cookie Policy — STD-LEGAL-004

| Requirement | Where | Status |
| --- | --- | --- |
| Purpose information and consent (LEK 9 kap. 28 §) | §3, §4 | Covered |
| The strictly-necessary exemption | §3, §4 — sound preference set by the user only | Covered |
| No pre-ticked consent, no cookie wall | §2, §7 — no banner at all, because nothing non-essential exists | Covered |
| Reject as easy as accept | The cookie settings panel offers both buttons at equal prominence | Covered |
| Withdrawal of consent | §7 — three routes (footer control, browser clear, private window) | Covered |
| Third-party requests disclosed | §6 | Covered |
| Supervisory authorities named | §10 — PTS for the cookie rules, IMY for the data | Covered |
| Accurate inventory | §4 table matches the code exactly | Covered |

**This is the document most exposed to drift.** Every storage key in §4 is used
verbatim from the source files. Any new storage, or any added analytics, makes
the policy wrong. The build does not currently detect that automatically; see
checklist item 11.

**Residual risk.** The claim "the site does not use cookies" is verified today.
It is also a claim that becomes false the moment a deployment adds a cookie for
any reason, including a platform-level one. The verification should be repeated
after every infrastructure change, and the README of this directory should be
updated if that happens.

---

## 5. Refunds & Cancellation — STD-LEGAL-005

| Requirement | Where | Status |
| --- | --- | --- |
| The 14-day right, and when it starts (DAL 2 kap. 10, 12 §§) | §2 | Covered |
| The withdrawal function and why it is not yet built (DAL 2 kap. 10 a §) | §3 | Covered — see the analysis below |
| The exceptions, stated precisely (DAL 2 kap. 11 §) | §4 | Covered |
| No waiver of the right as a condition of ordering | §4, §12 | Covered |
| Partial performance and payment for work done (DAL 2 kap. 13–15 a §§) | §5 | Covered |
| Refund timing and method (14 days, same means) | §6 | Covered |
| Cancellation of work in progress | §7 | Covered |
| How to send a request, with a durable receipt | §8 | Covered |
| Business customers have no statutory withdrawal | §9 | Covered |
| Refunds for defects are separate from withdrawal | §10 | Covered |
| Returns and diminished value | §11 | Covered |
| ARN and the courts | §13 | Covered |
| No "all sales are final" language | §12 states the opposite explicitly | Covered |

**The withdrawal-function analysis.** This is the most technical decision in the
set and deserves to be stated plainly. Since 19 June 2026, an online interface
used to conclude distance contracts must offer a withdrawal function. Stilledev's
website is an online interface, but **no distance contract is currently concluded
through it** — orders are confirmed by email or through a written offer. The
statutory duty therefore does not bite today. The document says this, and commits
that the function will be built before any online checkout goes live.

**This must be revisited the moment an online checkout, a payment flow or a
"buy" button is added.** It is checklist item 2, and it is the single most
time-sensitive item in this review, because the consequence of getting it wrong
is that the withdrawal period can extend to a year.

---

## 6. AI Usage Policy — STD-LEGAL-006

| Requirement | Where | Status |
| --- | --- | --- |
| Disclose that the user is interacting with AI (AI Act Art. 50(1)) | §2, §4; the interface says so too | Covered |
| Mark AI-generated content where required (Art. 50(2)–(4)) | §5 | Covered |
| Deepfake and synthetic media disclosure | §5 | Covered |
| No prohibited practice (Art. 5) | §4 states none is used | Covered |
| Role: deployer, not provider | §4 | Covered |
| High-risk projects assessed before acceptance | §4 | Covered |
| Human oversight | §1, §8 | Covered |
| Provider commitments attributed, not adopted | §7 | Covered |
| No claim that AI output is owned outright | §9 | Covered |
| No claim that AI output is always accurate | §3, §9 | Covered |
| No planned feature described as live | §10 and the local-fallback paragraph in §2 | Covered |

**How BudAI actually behaves**, verified in `api/conversation.mjs`: it calls
Anthropic with `max_tokens: 550` and a system prompt that instructs it to say
when it is unsure, not to invent prices, clients or projects, and not to claim to
send emails. When the key is absent the endpoint returns 503; the browser-side
fallback answers from a fixed fact set. **The policy's description matches this
exactly**, including the fallback and the instruction not to invent prices.

**Residual risk.** The AI Act is still being implemented through guidance and
delegated acts. The document labels its role analysis as "our own assessment" —
that framing is accurate and should be kept. If an AI feature is added to a
high-risk area, §4 requires a fresh assessment before the work is accepted.

---

## 7. Intellectual Property & Licensing — STD-LEGAL-007

| Requirement | Where | Status |
| --- | --- | --- |
| Ownership of the site and studio materials | §1 | Covered |
| The exact copyright line | §1 — "© 2026 Stilledev. All rights reserved." | Covered |
| Permitted use and prohibitions | §2 | Covered |
| What a client receives, and when | §3 | Covered conditionally — depends on the contract template |
| Portfolio use | §4 | Covered |
| Third-party components and their licences | §5 | **Open** — several licences unconfirmed, see below |
| No registered trademark claim | §6 | Covered |
| Infringement reporting | §7 | Covered |
| No implied licences | §8 | Covered |
| Legal framework (Upphovsrättslagen) | §9 | Covered |

**Open licence questions.** These are recorded in
[third-party-licenses.md](third-party-licenses.md) and are **not resolved** by
writing the policy:

1. **QRious (GPL v3)** — used in the site. The document says its status "is
   being reviewed". Publishing that sentence is honest; it is not a resolution.
   The licence question must be settled or the component replaced.
2. **NB Architekt** — a commercial typeface. Whether the current licence covers
   this use, and whether PDF embedding is permitted, must be confirmed. Embedding
   a font in a PDF is a distribution event under many font licences.
3. **The audio tracks** — provenance unverified for several files. The document
   does not represent them as licensed to third parties, which is the safest
   available statement, but the underlying question remains.
4. **The bundled developer portfolio** — carries a personal/educational licence
   that prohibits commercial use. The document states it is not part of the
   service offering. **Confirm this is true** and consider whether it should ship
   in a production build at all.

**The copyright line.** It is enforced by the build: `check-legal.mjs` fails if
any generated document is missing it. It appears on the page footer, in every
PDF, in every DOCX and in the XMP metadata of the PDF. It does **not** replace
third-party notices, which are preserved separately.

---

## 8. The Legal Center index — Overview

| Requirement | Where | Status |
| --- | --- | --- |
| Who publishes the legal documents | `publisher-and-responsibility` | Covered |
| How they are maintained and versioned | `how-these-documents-are-maintained` | Covered |
| Which language version governs | `language-versions` | **Open** — see below |
| How to contact the publisher | `legal-inquiries` | Covered |
| No claim of legal advice | States no legal advice is given | Covered |
| No regulated-status claim | States no registered trademark, authorisation or licence | Covered |

**The language question.** The overview says both language versions carry the
same rights and that a discrepancy is resolved in favour of the reader's
reasonable expectation, rather than declaring one version legally dominant.
Declaring Swedish to prevail is the conventional choice, but it is a **business
and legal decision for the owner**, and the instructions require owner approval
before any precedence clause is added. This is checklist item 6. Until it is
decided, the neutral formulation stands.

---

## 9. Cross-document consistency

These were checked mechanically, not by eye:

| Check | Method | Result |
| --- | --- | --- |
| Identical section anchors in en and sv | `build-legal.mjs` validates; anchors are compared as ordered lists | Passes for all 7 documents |
| No empty section in either language | Build validates block counts | Passes |
| Read page and fragment render the same article | `check-legal.mjs` compares the normalised article body | Passes |
| Every TOC anchor exists | `check-legal.mjs` resolves each `#id` | Passes |
| Every internal link resolves | `check-legal.mjs` walks the generated links | Passes |
| Copyright on every document | `check-legal.mjs` | Passes |
| No draft shown as in force | `check-legal.mjs` inspects the status badge text | Passes |
| PDF has structure tree, outline, identifier | `check-legal.mjs` inspects the PDF bytes | Passes |
| PDF/DOCX hashes match `versions.json` | `check-legal.mjs` recomputes SHA-256 | Passes |
| Swedish text is genuinely Swedish | `check-legal.mjs` marker heuristic | Passes |

The Swedish text is not a literal translation. Sentences were rewritten to read
naturally in Swedish while carrying the same rights. Two places where the
wording necessarily diverges, and why:

- **"Legal." becomes "Juridik."** — the wordmark is translated rather than left
  in English, because a Swedish reader seeing "Legal." would read it as an
  English label. The strapline is translated in the same way, "Byggt på
  transparens. Utformat för förtroende.", expressing the identical idea.
- **Statute names are given in Swedish** in the Swedish text (e.g.
  "distansavtalslagen (2005:59)") and in English with the Swedish name in
  parentheses in the English text, so a reader in either language can find the
  actual instrument.

**Material differences between the languages: none identified.** Where a right
exists, it is stated in both. This was checked document by document against the
anchors and the remedy sections.

---

## 10. Laws considered and found not to apply

Recording this prevents the same analysis being redone and prevents a future
editor from adding an inapplicable citation.

| Instrument | Why not relied on |
| --- | --- |
| **Aktiebolagslagen** | Stilledev is a sole proprietorship, not a limited company |
| **Konsumentkreditlagen (2026:1011)** beyond the linked-credit mention | No credit is offered |
| **Distansavtalslagen's financial-services chapter** | No financial services are offered |
| **GDPR Art. 37 (DPO)** | No regular and systematic monitoring at scale, no large-scale special category processing → no mandatory DPO; the policy states none is appointed |
| **NIS2** | Stilledev is not in an Annex I or II sector and is below the size threshold |
| **DSA platform obligations** | The site is not an online platform or marketplace; the IP document says so |
| **AI Act high-risk obligations** | No current system falls within Annex III; the policy commits to assessing before accepting such work |
| **Åldersgränser (Lag 2026:1595)** | Not yet in force; noted in sources only |
| **Marknadsföringslagen sanctions** | No marketing claim is made that would attract them; the Act is cited only for the misleading-practice framing |

---

## 11. What this review does not establish

It is important to be explicit about the limits of this document.

- It is **not a legal opinion**. It is an engineering and drafting review against
  primary sources.
- It does **not** confirm that the owner's actual business practice matches the
  text. Several defaults (payment terms, acceptance windows, retention periods)
  are proposals, marked as open items.
- It does **not** resolve the third-party licence questions. It records them.
- It does **not** verify the Swedish text to the standard a Swedish lawyer
  would. The text was written in Swedish and reviewed for internal consistency;
  a native legal review is an approval item.
- It does **not** guarantee that a statute has not been amended since the
  consolidation was read.

The purpose is to make the remaining work visible and small, not to declare it
finished. The checklist is the operative document.
