# Stilledev Legal Center

`/legal` opens the Legal Center in the existing Contact scene. Each document has a stable English route and a Swedish equivalent under `/legal/sv`. The reading versions under `/legal/read` work without WebGL and keep headings, language navigation and print formatting. Legacy Privacy Notice and GDPR URLs still lead to the relevant content.

## Publishing an edition

The English and Swedish texts live in `legal/documents.mjs`. The interface and PDFs use the same source. Only documents with reviewed bilingual `sections` and recorded metadata receive a release version or PDF link. The existing notice shows a last-updated date of 10 December 2026. Its effective date was unspecified and remains unspecified in the migrated documents. The displayed version identifies the bilingual content.

1. Approve both languages and record the actual effective and update dates. Use stable section IDs so existing deep links remain useful.
2. Run `node scripts/build-legal.mjs --release-pdfs` with Python Playwright and its Chromium browser installed. A system Chromium path can be set with `LEGAL_CHROME`. The command prepares missing PDFs from the same content and keeps earlier versions.
3. Review both HTML versions and the tagged PDFs. Include the versioned PDF files when the release is approved. Run `sh scripts/build-site.sh` to validate and build the site.

The production build works from the included PDFs and needs no browser or new npm dependency. The public `/legal/versions.json` lists the current content version, effective date, locale-specific page, immutable PDF URL and PDF checksum for released documents. Store approved PDFs at their existing paths when releasing a new edition.

## Future checkout and durable records

A checkout can resolve the applicable product, buyer type, language and released term versions before collecting acceptance. The order record should retain the selected document versions, their PDF checksums, and the acceptance event. Keep the specific versioned PDFs sent with the order confirmation so buyers receive the terms that applied to their purchase. Any required separate consent or acknowledgment, including for immediate delivery of digital content, needs a flow designed for the actual product and a reviewed legal basis. The Legal Center itself collects no acceptance.

## Drafts for the owner

The notes below are internal working drafts. The build does not copy this file into the site. The corresponding public routes contain contact information while approval is pending.

| Document | Proposed sections and facts to confirm |
| --- | --- |
| Terms of Service | Identify the services and the supplier. Confirm account requirements where relevant, acceptable use, support scope, changes, suspension, liability and dispute handling. Verify how project agreements, product-specific terms and mandatory consumer rights interact. |
| Terms of Purchase | Confirm legal business identifiers, required contact and address details, products sold to consumers and businesses, how a contract is formed, taxes and total price, payment methods, delivery and confirmation. Review pre-contract information and the durable confirmation flow for distance sales and digital products. |
| Refunds & Cancellation | Confirm which offerings support cancellation, withdrawal or refunds and which channels accept requests. Review the statutory information and withdrawal form requirements for consumers, digital content exceptions or consent dependencies, complaint procedures, and any separate B2B rules. |
| AI Usage Policy | Confirm BudAI capabilities, product-specific limitations, intended users, acceptable use, review or escalation routes and how model output can be used. Verify the production provider setup, what is sent, and provider or service retention and training terms before publishing additional claims. |
| Intellectual Property & Licensing | Confirm ownership of studio and commissioned work, delivery of source or assets, license scope, third-party and open-source components, and any separately negotiated rights. |
| Privacy and Cookie Policies | Recheck provider contracts, data transfers, production configuration, retention and any future storage or analytics against actual operations. The migrated website notice and browser preferences reflect the existing documented behavior. |

Any new or materially changed policy should be reviewed in the context of the applicable Swedish and EU requirements before publication. Review GDPR and the applicable rules for e-commerce, distance contracts, consumer protection, and digital services against the actual sales and delivery flow.
