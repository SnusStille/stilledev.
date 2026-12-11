// Single source of truth for Stilledev's legal identity, contact details and
// copyright line. Every legal document, PDF, DOCX export and footer reads from
// here so the wording cannot drift between outputs.
//
// The organisation number was supplied by the owner on 2026-12-11 and checked
// against the Luhn rule before it was recorded. A sole proprietorship is not
// registered for VAT until it crosses the turnover threshold, so no VAT number
// is stated; the documents describe VAT as included where it applies rather
// than claiming a registration that does not exist.

export const COPYRIGHT = "© 2026 Stilledev. All rights reserved.";

// Literal tokens that must never appear in published legal source. The build
// fails if any of them survives into a document marked published.
export const PLACEHOLDERS = [
    "[organisation number]",
    "[VAT registration number]",
    "[full business address]",
];

export const BRAND = {
    name: "Stilledev",
    legalForm: {
        en: "a sole proprietorship (enskild firma)",
        sv: "en enskild firma",
    },
    operator: "Oliver Stille",
    organisationNumber: "021206-5254",
    vatRegistered: false,
    place: {
        en: "Gothenburg, Sweden",
        sv: "Göteborg, Sverige",
    },
    website: "https://stilledev.se",
    email: "info@stilledev.se",
    // Registered facts as they should appear in a document body, per language.
    identity: {
        en: "Stilledev — Oliver Stille, a sole proprietorship in Gothenburg, Sweden. Organisation number 021206-5254. Not registered for VAT.",
        sv: "Stilledev — Oliver Stille, enskild firma i Göteborg. Organisationsnummer 021206-5254. Ej momsregistrerad.",
    },
    vatNote: {
        en: "Stilledev is not registered for VAT. No VAT is added to prices.",
        sv: "Stilledev är inte momsregistrerad. Ingen moms tillkommer på priser.",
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
