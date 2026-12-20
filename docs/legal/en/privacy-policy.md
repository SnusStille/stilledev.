# Privacy Policy

This policy explains how Stilledev handles personal data. It covers the website, the BudAI assistant, messages you send us, and the work we do for clients. It describes what actually happens in the current implementation; where something is planned but not yet built, it says so.

<!-- id: controller -->
## 1. Who is responsible

The controller for the processing described here is:

Stilledev — Oliver Stille, a sole proprietorship in Gothenburg, Sweden. Organisation number 021206-5254. Not registered for VAT.
Contact for privacy matters: info@stilledev.se, with "Privacy" in the subject line.

A separate data protection officer has not been appointed. Privacy questions go to the address above and are answered by the person responsible for the processing.

<!-- id: scope -->
## 2. Scope of this policy

This policy covers personal data processed when you:

- visit stilledev.se or read our legal documents;
- use BudAI or another interactive feature on the website;
- send us a message through the private message form or by email;
- inquire about, order or receive services;
- are named as a contact person for a client, supplier or partner;
- visit our public profile pages.

It does not cover third-party sites we link to, or a client's own processing of personal data in a system we have built for them. In the latter case the client is normally the controller and we act as a processor under a separate data processing agreement.

<!-- id: website -->
## 3. When you visit the website

Vercel hosts the website and its server functions. Our own endpoints process technical requests and functional usage counts. We use necessary session cookies for protected access, BudAI and project drafts. You can read about browser storage in the Cookie Policy.

What is inevitably processed when any website is visited:

| Data | Why | Legal basis |
| --- | --- | --- |
| IP address, requested URL, time of request, user agent, HTTP status | To deliver the page and keep the service secure | Legitimate interest (Art. 6(1)(f) GDPR) in operating a secure website |
| Security and abuse-prevention data in the hosting platform | To detect attacks and misuse | Legitimate interest, and legal obligations where they apply |

The hosting provider processes technical logs as our processor. Log retention is set by the provider's configuration and is not used by us to build profiles of visitors.

We do not attempt to identify individual visitors from these logs.

<!-- id: storage -->
## 4. Browser storage and your choices

The site stores a small amount of information in your browser to remember a preference. It does not store advertising identifiers or cross-site identifiers.

| Storage | Name | Purpose | Lifetime |
| --- | --- | --- | --- |
| localStorage | `stilledev.preferences` | Remembers whether you asked us to remember your sound setting and what that setting is | 180 days, then removed automatically |
| sessionStorage | `stilledev.session-muted` | Keeps the sound muted during the current browsing session | Until the tab is closed |
| sessionStorage | `stilledev.music-position:*` | Resumes background music at the same point within a session | Until the tab is closed |
| sessionStorage | `stilledev.music-handoff` | Carries the music state between pages of the site | Until the tab is closed |
| sessionStorage | `stilledev.bug.*` | Remembers Bug’s visibility and quiet mode. With optional storage enabled, also remembers the last landing side and joke. | Until the tab is closed |

The preference is written only after you make a choice in the cookie panel. If you reject cookies, the site still works; only the convenience of a remembered sound setting is lost. You can change or withdraw your choice at any time through the "Open cookie settings" button in section 7 of the Cookie Policy, which also offers "Undo my choice".

The sound setting is a functional preference, not a tracking identifier. It is not combined with other data to profile you.

<!-- id: budai -->
## 5. BudAI and the AI assistant

**BudAI workspace.** The necessary __Host-eco_sid session cookie keeps you signed in for up to 24 hours. On the website, we store account email, a salted password hash for email sign-in, conversations and projects in Supabase to provide the requested service. Guest sessions expire after one day. Account conversations stay private until you delete them or your account. Anthropic processes recent messages, any attached file and relevant project context to answer your request. Keep secrets and sensitive personal information out of prompts. The separate local development environment uses eco_sid, local storage and an on-device model when selected.

**Google sign-in.** When available, you can choose to sign in at Google. Google receives technical connection details and knows you use BudAI. We validate the response and keep your verified email and Google account identifier for sign-in and account security until you delete your account. We do not retain Google access tokens. BudAI does not send your chats to Google when you sign in.

**Launch Check.** Your selections and date are processed in the browser. Downloaded files are yours to keep. Opening a step in BudAI fills in the project type and step locally. You choose whether to send the prompt.

Scan requests a public page and a small sample of same-site links. Only use sites you may check. Query parameters are discarded. The site and any network proxy see the requests. If PageSpeed is enabled, Google also receives the URL. A standalone report expires after one hour. If you discuss it with BudAI it also becomes part of that conversation. Only a separate, confirmed enquiry shares the chosen conversation, report, requirements, contact details and generated summary with the studio. Enquiries and usage records are marked for automatic removal after 90 days. If you choose to compare scans, the tab stores the page address, check names, timings and size until you clear the reference or close the tab. Deleting a chat does not withdraw a submitted enquiry. Contact us for removal.

HostHuset is our optional hosting and infrastructure partner. Following a link connects you to the provider. BudAI may count the click without forwarding your chat. A referral may earn commission. Hosting requires a separate agreement. BudAI prices illustrate possible plans. Live subscriptions and payments are disabled. We will explain billing data and the payment provider before enabling paid orders.

BudAI is Stilledev’s own AI workspace and product. To generate replies and project-brief suggestions, the selected message, any attachment and relevant context are sent through a Stilledev endpoint to Anthropic, which currently provides the underlying language model. BudAI has its own interface and service; it is not another provider’s branded assistant. The provider is identified here for transparency. The reply is returned to your workspace.

| What is processed | Why | Legal basis |
| --- | --- | --- |
| The message you write | To generate a reply | Legitimate interest (Art. 6(1)(f)) in offering an informational assistant, or consent where you choose to use it |
| A hashed form of your IP address, held in memory | To rate-limit requests and prevent abuse | Legitimate interest in protecting the service |

Things you should know before you type:

- Do not enter personal data, confidential business information, credentials or anything you would not put in an ordinary email to a stranger.
- The endpoint keeps a counter keyed to a hash of your IP address in the server's memory for the current rate-limit window. It does not write a message log of its own.
- The message is transmitted to Anthropic for processing. Anthropic's commercial terms state that customer inputs are not used to train its models, that the customer retains ownership of inputs and outputs, and that API data is deleted within 30 days, subject to stated exceptions such as abuse enforcement and legal obligations. Those commitments are Anthropic's, are described in its own terms, and may change; they are not a promise by us about a provider's internal operations.
- If the AI provider is not configured or is unavailable, the site falls back to a local guide that answers from a fixed set of studio facts in your browser. In that mode no message leaves your device.
- The assistant is instructed not to invent prices, commitments or identities, and to say when it is unsure. It is a language model and can still be wrong. Do not rely on it for legal, financial or safety-critical advice.

<!-- id: messages -->
## 6. When you contact us

If you use the private message form, we collect your name, your email address and your message. The message is delivered to us by email through Resend, an email delivery provider.

| Data | Why | Legal basis | Retention |
| --- | --- | --- | --- |
| Name, email, message | To answer you and keep a record of the conversation | Legitimate interest in responding to inquiries; consent where you choose to send it | For as long as needed to handle the inquiry, then normally up to 24 months for correspondence that is not part of a client relationship |
| Email correspondence | To manage the relationship and any agreement | Performance of a contract, or legitimate interest | As above, or for the period required by bookkeeping law when the correspondence forms part of a business transaction |

We do not use your message for marketing. We do not add you to a newsletter. We do not sell contact details.

<!-- id: projects -->
## 7. Clients, suppliers and project contacts

When you are involved in a project — as a client contact, a supplier, a subcontractor or an approver — we process your name, role, employer, work contact details and the correspondence related to the project.

The purpose is to plan, deliver and document the work, to manage access to systems, and to meet contractual and legal obligations. The legal basis is performance of a contract or the steps leading up to one, legitimate interest in running the business, and legal obligation where bookkeeping or tax law requires records to be kept.

Project documentation that contains personal data is kept for the duration of the project and the period required for warranties, disputes and bookkeeping. Records that must be kept under the Bookkeeping Act (1999:1078) are retained for seven years after the end of the calendar year in which the financial year ended, and are stored within the EU/EEA.

<!-- id: invoicing -->
## 8. Invoices and bookkeeping

When you buy something from us, we process the information needed to invoice you and to keep statutory accounts: name, company, address, organisation or personal identity number where required, email, what was bought and the amount.

The legal basis is legal obligation (Art. 6(1)(c) GDPR) under bookkeeping and tax legislation, and performance of a contract. Accounting records are kept for seven years in accordance with the Bookkeeping Act and are stored within the EU/EEA. This retention obligation overrides deletion requests for the records it covers.

<!-- id: ai-in-projects -->
## 9. AI in client projects

Where we use AI tools in client work, the client is informed in the offer or during the project. The rules depend on the data:

- No client personal data is entered into a public or consumer AI service.
- Where a project requires AI processing of personal data, we use an enterprise API arrangement, document the processing in the data processing agreement, and assess whether a transfer or a transfer impact assessment is required.
- Output that will be published or used in a decision that affects people is reviewed by a human before use.

Our general position on AI use, including the AI Act duties that apply to us, is set out in the AI Usage Policy.

<!-- id: recipients -->
## 10. Who receives personal data

We keep the number of recipients small. The categories are:

| Recipient | What they receive | Role |
| --- | --- | --- |
| Vercel | Hosting, technical logs, request data | Processor |
| Resend | Name, email address and content of messages sent through the contact form | Processor |
| Google | Account identifier and verified email for optional Google sign-in | Independent controller for its sign-in service |
| Anthropic | Message text submitted to BudAI | Processor, or independent controller for its own safety operations as described in its terms |
| Email provider | Correspondence sent to and from info@stilledev.se | Processor |
| Accountant and financial systems | Invoice and bookkeeping data | Processor or independent controller under professional obligations |
| Authorities, courts and advisers | Only what is required or necessary in a legal matter | Independent controller, or recipient on a legal basis |

We do not sell personal data. We do not share it for advertising. A current list of processors is maintained internally and can be provided on request.

<!-- id: transfers -->
## 11. Transfers outside the EU/EEA

Our own organisation and our bookkeeping records are located in Sweden. Some service providers process data outside the EU/EEA, primarily in the United States. Where that happens, the transfer relies on an adequacy decision such as the EU–US Data Privacy Framework where the provider is certified, or on the European Commission's Standard Contractual Clauses together with supplementary measures.

Anthropic states that its commercial API is operated for EEA customers by Anthropic Ireland Limited and that data is processed under its data processing addendum. Vercel and Resend publish their own transfer mechanisms in their data processing agreements. You can ask us for the relevant details of the safeguards that apply to a specific provider.

<!-- id: retention -->
## 12. How long data is kept

We keep personal data only as long as needed for the purpose it was collected, or as long as the law requires.

- Messages that are not part of a client relationship: normally up to 24 months after the conversation ends.
- Client project correspondence and documentation: for the project and the warranty and dispute period that follows, plus any period required by law.
- Invoices and accounting records: seven years after the end of the calendar year in which the financial year ended.
- Server logs held by the hosting provider: according to the provider's configured retention.
- AI request counters: held in memory for the rate-limit window, then discarded.

When a retention period ends, data is deleted or irreversibly anonymised.

<!-- id: your-rights -->
## 13. Your rights

Under the GDPR you have the right to:

- be informed about how your data is processed — this policy is part of that;
- access the personal data we hold about you and receive a copy;
- have inaccurate data corrected;
- have data erased where there is no longer a legal basis for keeping it;
- restrict processing while a question about accuracy or lawfulness is resolved;
- object to processing based on legitimate interest;
- receive data you provided in a portable format where the processing is based on consent or contract and is carried out automatically;
- withdraw consent at any time, without affecting processing that already took place;
- not be subject to a decision based solely on automated processing that produces legal or similarly significant effects.

To exercise a right, write to info@stilledev.se. We reply within one month and may extend that period by up to two further months for complex requests, in which case we tell you why. We may need to verify your identity before acting. Exercising your rights is free.

Some rights are limited by legal obligations, for example the duty to keep accounting records. Where that applies we explain the limitation in our reply.

<!-- id: complaints -->
## 14. Complaints

If you think we have processed your personal data incorrectly, tell us first — most issues can be resolved directly.

You always have the right to complain to the Swedish Authority for Privacy Protection (IMY):

Integritetsskyddsmyndigheten, Box 8114, 104 20 Stockholm, Sweden.
Telephone: +46 (0)8 657 61 00. Email: imy@imy.se. Website: imy.se.

If you live in another EEA country, you can also complain to your national supervisory authority.

<!-- id: security -->
## 15. Security

We protect personal data with measures proportionate to the risk: encrypted connections (HTTPS) for all traffic, access control on the systems we use, the principle of least privilege for third-party integrations, and a small number of people with access to data.

The private message endpoint accepts only requests from the site itself, limits request size, validates input and rate-limits by hashed IP address. Secrets are kept in the hosting platform's environment configuration and are not committed to the repository.

No system is perfectly secure. If a personal data breach occurs that is likely to result in a risk to your rights, we report it to IMY within 72 hours where required and inform you without undue delay where the law requires it.

<!-- id: children -->
## 16. Children

The website and our services are intended for adults and for representatives of organisations. We do not knowingly collect personal data about children.

In Sweden, a child can consent to information society services from the age of 13 under the Swedish Data Protection Act (2018:218). Below that age, consent must be given by a guardian. If we learn that we have collected data about a child without the required consent, we delete it.

<!-- id: changes -->
## 17. Changes to this policy

We update this policy when our processing changes, when we change a provider, or when the law requires it. The current version and its dates are shown at the top of the document and in the Legal Center.

If a change materially affects how we process your data, we announce it on the website before it takes effect. Continuing to use the website after a change means you accept the updated policy for processing that has a legitimate-interest or legal-obligation basis; where processing relies on consent, we ask again.

<!-- id: contact -->
## 18. Contact

Stilledev, Gothenburg, Sweden. Website: stilledev.se. Email: info@stilledev.se.

Write with "Privacy" in the subject line for any question about this policy or about your personal data. We answer in Swedish or English.
