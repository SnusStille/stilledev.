# Data processing inventory

Every personal data flow in the current implementation, recorded so that the
Privacy Policy can be checked against the system rather than the other way
round. This is the record of processing activities described in Art. 30 GDPR,
in plain form.

**Last verified against the code:** 11 December 2026.
**Re-verify when:** a provider changes, a feature is added, a storage key
appears, or the deployment configuration changes.

---

## 1. Controller and processors

**Controller:** Stilledev — Oliver Stille, sole proprietorship, Gothenburg,
Sweden. Contact: info@stilledev.se.

No data protection officer is appointed; on the processing below, none is
mandatory under Art. 37.

| Processor | Service | Data | Location | Safeguard |
| --- | --- | --- | --- | --- |
| Vercel Inc. | Static hosting, serverless functions, edge routing | IP, URL, timestamp, user agent, HTTP status | Global edge; US parent | DPA; EU–US DPF and/or SCCs |
| Resend, Inc. | Transactional email for the private message form | Name, email, message body | US | DPA; SCCs |
| Anthropic Ireland Ltd | Language model inference for BudAI | Message text only | EEA entity; processing described in its terms | Commercial terms + DPA; no training on inputs; API data deleted ≤30 days |
| Email provider (info@stilledev.se) | Mailbox | Correspondence | EU | DPA |
| Accounting/accountant | Invoices, bookkeeping | Invoice data | Sweden | Professional confidentiality; BFL retention |

Anthropic's role is worth stating precisely: as the model provider it processes
the message to return a completion, and separately acts on its own
responsibility for abuse enforcement and legal compliance, as its terms
describe. The Privacy Policy says this rather than calling it a pure processor.

---

## 2. Processing activities

### 2.1 Website visit

| | |
| --- | --- |
| **Purpose** | Deliver the page; keep the service secure |
| **Data** | IP address, requested URL, timestamp, user agent, HTTP status, referrer |
| **Source** | The request itself |
| **Legal basis** | Legitimate interest, Art. 6(1)(f) — operating a secure website |
| **Recipients** | Vercel (processor) |
| **Retention** | Provider log retention; not used to build visitor profiles |
| **Automated decisions** | None |
| **International transfer** | Possible, depending on the edge node; covered by the DPA |
| **How it is verified** | `vercel.json` routes; no analytics package in the repository |

### 2.2 Browser storage — sound preference

| | |
| --- | --- |
| **Purpose** | Remember that the visitor asked us to remember their sound setting, and what it is |
| **Data** | A boolean pair: `rememberAudio` and, if remembered, `muted`; an `expires` timestamp |
| **Storage** | `localStorage` key `stilledev.preferences` |
| **Set when** | Only after the visitor chooses "Accept cookies" |
| **Lifetime** | 180 days, enforced in `stilledev-preferences.js`; removed on read if expired |
| **Legal basis** | LEK 9 kap. 28 § exemption for a user-requested service — the value is set by the user, holds only the preference, and is used for nothing else. Under GDPR: consent (the choice itself) or legitimate interest |
| **Recipients** | None — never leaves the browser |
| **How it is verified** | `assets/js/stilledev-preferences.js` |

### 2.3 Browser storage — session state

| Key | Purpose | Lifetime |
| --- | --- | --- |
| `stilledev.session-muted` | Keep sound muted for the tab | Until the tab closes |
| `stilledev.music-position:*` | Resume background music where it stopped | Until the tab closes |
| `stilledev.music-handoff` | Carry music state between pages | Until the tab closes |

`sessionStorage` only. No identifier, no server transmission. Described in
Cookie Policy §4.

### 2.4 Private message form

| | |
| --- | --- |
| **Purpose** | Answer the inquiry; keep a record of the conversation |
| **Data** | Name, email address, message (≤ 2,000 characters), hashed IP for rate limiting |
| **Flow** | Browser → `POST /api/conversation` → Resend → info@stilledev.se |
| **Legal basis** | Legitimate interest in responding to inquiries; consent where the visitor chooses to send |
| **Rate limiting** | `sha256(IP + ":" + mode)` held in an in-process `Map`, 3 requests/minute for private messages; the map is discarded with the function instance and is never written to storage |
| **Validation** | POST only; same-origin check; JSON only; payload ≤ 24 kB; email format check; `requestId` must be a UUID |
| **Failure behaviour** | If `RESEND_API_KEY` or `CONTACT_FROM_EMAIL` is unset, returns 503 and stores nothing |
| **Retention** | In the mailbox. Policy states normally up to 24 months for non-client correspondence — **a proposed default, see checklist item 4** |
| **Recipients** | Resend (processor), the mailbox provider (processor) |

### 2.5 BudAI

| | |
| --- | --- |
| **Purpose** | Answer questions about the studio |
| **Data** | The message text (≤ 2,000 characters); hashed IP for rate limiting |
| **Flow** | Browser → `POST /api/conversation` → Anthropic Messages API → browser |
| **Model parameters** | `max_tokens: 550`; fixed system prompt describing the studio |
| **Legal basis** | Legitimate interest in offering an informational assistant; consent where the visitor chooses to use it |
| **Our own logging** | None. The endpoint keeps only the rate-limit counter. No conversation history is stored by us |
| **Provider processing** | Anthropic. Its terms state inputs are not used for training, and API data is deleted within 30 days subject to stated exceptions |
| **Fallback** | If the API key or model is unset, returns 503; the browser-side guide answers from a fixed fact set and sends nothing |
| **Retention** | Provider-side per its terms; nothing retained by us |
| **Special category data** | None requested; the interface warns users not to enter personal or confidential data |

**Why the "no logging" claim is safe to make:** verified by reading
`api/conversation.mjs` in full. There is no `console.log` of message content and
no datastore write.

### 2.6 Client projects

| | |
| --- | --- |
| **Purpose** | Plan, deliver and document the work; manage access; meet contractual and legal duties |
| **Data** | Contact names, roles, employers, work contact details, correspondence, access credentials (in a password manager, not in the repository) |
| **Legal basis** | Contract or pre-contract steps, Art. 6(1)(b); legitimate interest, Art. 6(1)(f); legal obligation, Art. 6(1)(c) where bookkeeping applies |
| **Recipients** | Subcontractors where used (under confidentiality); providers in §1 |
| **Retention** | Project duration plus warranty and dispute period; bookkeeping records 7 years per BFL 7 kap. 2 § |
| **Where** | EU/EEA; bookkeeping records stored in Sweden |

### 2.7 Invoicing and bookkeeping

| | |
| --- | --- |
| **Purpose** | Invoice, account, and meet statutory bookkeeping and tax duties |
| **Data** | Name, company, address, organisation or personal identity number where required, email, purchase details, amount |
| **Legal basis** | Legal obligation, Art. 6(1)(c) — BFL and tax legislation; contract, Art. 6(1)(b) |
| **Retention** | 7 years after the end of the calendar year in which the financial year ended (BFL 7 kap. 2 §), stored in Sweden |
| **Deletion requests** | Cannot override the statutory retention; the Privacy Policy says so explicitly |

### 2.8 AI in client projects

| | |
| --- | --- |
| **Purpose** | Deliver AI features the client has commissioned |
| **Data** | Depends on the project; documented in the DPA for that engagement |
| **Rules** | No client personal data in consumer AI services; enterprise API only; transfer assessment where needed; human review of output that affects people |
| **Legal basis** | Contract with the client; the client is normally the controller for end-user data and Stilledev the processor |

---

## 3. The complete storage inventory

Every key the site writes, verified by searching the shipped JavaScript:

| Storage | Key | Written by |
| --- | --- | --- |
| `localStorage` | `stilledev.preferences` | `assets/js/stilledev-preferences.js` |
| `sessionStorage` | `stilledev.session-muted` | `assets/js/stilledev-music.js` |
| `sessionStorage` | `stilledev.music-position:*` | `assets/js/stilledev-music.js` |
| `sessionStorage` | `stilledev.music-handoff` | `assets/js/stilledev-music.js` |
| Cookie | — | **none** |

`document.cookie` was searched across the shipped site: **zero occurrences**
outside vendored and decompiled reference code, which is not served. There is no
analytics library, no tag manager, no advertising pixel and no third-party script
tag in `index.html`.

**Note on the consent banner.** `index.html` contains a `CookieNotice` shim in the
compiled app that returns `displayNotice = false` and does nothing on accept or
decline. It is inert. The functional consent control is the cookie settings panel
in `stilledev-preferences.js`, which is what the Cookie Policy describes. If that
shim is ever re-enabled, the Cookie Policy must be rewritten first.

---

## 4. Automated decision-making

None. No decision with legal or similarly significant effects is made about any
person by automated means. The Privacy Policy states the corresponding right.

BudAI's rate limiting is automated but has no such effect; it throttles requests,
it does not evaluate a person.

---

## 5. Security measures in place

| Measure | Detail |
| --- | --- |
| Transport | HTTPS everywhere |
| Secrets | Environment configuration; not committed |
| Input validation | Same-origin, content-type, size, format, length checks in `api/conversation.mjs` |
| Rate limiting | Per hashed IP, in memory, per mode |
| Access control | Least privilege on provider accounts |
| Data minimisation | No accounts, no profiles, no analytics |
| Backups | Provider-managed; no personal data in the repository |

Not claimed: no certification, no penetration test, no formal ISMS. The Privacy
Policy §15 describes measures without promising immunity from breach — that
wording is accurate and should not be strengthened.

---

## 6. Breach procedure

1. Contain: revoke keys, disable the affected endpoint or feature.
2. Assess: what data, whose, how many, what risk.
3. Notify IMY within **72 hours** of becoming aware, where the breach is likely
   to result in a risk to rights and freedoms (Art. 33).
4. Notify affected individuals without undue delay where the risk is high
   (Art. 34).
5. Record the incident, the assessment and the response.

The Privacy Policy states this commitment; this file records the steps.

---

## 7. Gaps and open items

| Gap | Consequence | Checklist reference |
| --- | --- | --- |
| Postal address not yet supplied | Art. 13(1)(a) identification incomplete | Item 1 |
| Official org number and VAT status not supplied | Pre-contract information incomplete | Items 1, 5 |
| No signed DPAs held in this repository | Cannot be shown to a counterparty on request without them | Item 8 |
| Retention defaults are proposals | Policy may not match practice | Item 4 |
| No automated check for new storage keys | Cookie Policy can silently drift | Item 11 |
| No formal record of a DPO assessment | The "no DPO" statement is reasoned but not documented separately | Item 8 |

None of these gaps involves processing that should stop. They are documentation
and confirmation items.

## Contact and owner-managed projects

The server keeps submitted contact details, service, timeline, message and response status in stille_leads. The owner can send replies and quotations through Resend. The content, quoted total, submission key and provider acceptance timestamp are recorded in stille_outbox. A confirmed conversion creates or links a customer by email in stille_customers and records the project phase and next step in stille_projects. These tables are restricted to the service role. No customer authentication account is created. Refer to docs/contact-pipeline.md for deletion relationships, operational checks and retry handling.
