// Single source of truth for Stilledev's legal identity, contact details and
// copyright line. Every legal document, PDF, DOCX export and footer reads from
// here so the wording cannot drift between outputs.
//
// Only facts verified in the repository are recorded. Registration numbers,
// VAT status, postal address and similar identifiers are deliberately absent
// until the owner supplies them; see docs/legal/approval-checklist.md.

export const COPYRIGHT = "© 2026 Stilledev. All rights reserved.";

export const BRAND = {
    name: "Stilledev",
    legalForm: {
        en: "a sole proprietorship (enskild firma)",
        sv: "en enskild firma",
    },
    operator: "Oliver Stille",
    place: {
        en: "Gothenburg, Sweden",
        sv: "Göteborg, Sverige",
    },
    website: "https://stilledev.se",
    email: "info@stilledev.se",
    // Tracked approval gaps. The build refuses to publish a document while any
    // of these placeholders remain in published content.
    pending: {
        organisationNumber: "[organisation number]",
        vatNumber: "[VAT registration number]",
        postalAddress: "[full business address]",
    },
};

export const AUTHORITIES = {
    imy: {
        name: { en: "Swedish Authority for Privacy Protection (IMY)", sv: "Integritetsskyddsmyndigheten (IMY)" },
        url: "https://www.imy.se/",
    },
    arn: {
        name: { en: "National Board for Consumer Disputes (ARN)", sv: "Allmänna reklamationsnämnden (ARN)" },
        url: "https://www.arn.se/",
    },
    konsumentverket: {
        name: { en: "Swedish Consumer Agency", sv: "Konsumentverket" },
        url: "https://www.konsumentverket.se/",
    },
    pts: {
        name: { en: "Swedish Post and Telecom Authority (PTS)", sv: "Post- och telestyrelsen (PTS)" },
        url: "https://www.pts.se/",
    },
};

export const STATUS = {
    draft: { en: "Draft for review", sv: "Utkast för granskning" },
    review: { en: "Under review", sv: "Under granskning" },
    approved: { en: "Approved", sv: "Godkänd" },
    published: { en: "Published", sv: "Publicerad" },
};
