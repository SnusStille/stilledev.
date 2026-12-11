// © 2026 Stilledev. All rights reserved.
// Registry of every Legal Center document. Slugs map to public URLs
// (/legal/<slug>) and to the source files under legal/docs/<lang>/<slug>.mjs.
//
// metadata lives in legal/published/registry.json and records the lifecycle
// state, version and effective date. New drafts are always version "0.1",
// effectiveDate null and status "draft" — the build refuses to publish content
// whose metadata is not "published" with a real effective date.

import { readFileSync } from "node:fs";

const registry = JSON.parse(readFileSync(new URL("./published/registry.json", import.meta.url), "utf8"));

export const documents = [
    {
        slug: "overview",
        id: null,
        title: { en: "Legal", sv: "Juridik" },
        description: {
            en: "Legal information for Stilledev, its services and products.",
            sv: "Juridisk information om Stilledev, våra tjänster och produkter.",
        },
    },
    {
        slug: "terms",
        id: "STD-LEGAL-001",
        file: "terms-of-service",
        title: { en: "Terms of Service", sv: "Användarvillkor" },
        description: {
            en: "The general terms that apply when you use the Stilledev website, communicate with us or receive our services.",
            sv: "De allmänna villkor som gäller när du använder Stilledevs webbplats, kontaktar oss eller tar del av våra tjänster.",
        },
    },
    {
        slug: "purchase",
        id: "STD-LEGAL-002",
        file: "terms-of-purchase",
        title: { en: "Terms of Purchase", sv: "Köpvillkor" },
        description: {
            en: "How orders are placed and confirmed, how projects and custom software are delivered, and which rights apply to consumers and business customers.",
            sv: "Hur beställningar görs och bekräftas, hur projekt och skräddarsydd programvara levereras och vilka rättigheter som gäller för konsumenter och företagskunder.",
        },
    },
    {
        slug: "privacy",
        id: "STD-LEGAL-003",
        file: "privacy-policy",
        title: { en: "Privacy Policy", sv: "Integritetspolicy" },
        description: {
            en: "How Stilledev processes personal data across the website, BudAI, email and client projects, and how to exercise your rights.",
            sv: "Hur Stilledev behandlar personuppgifter på webbplatsen, i BudAI, via e-post och i kundprojekt, och hur du utövar dina rättigheter.",
        },
    },
    {
        slug: "cookies",
        id: "STD-LEGAL-004",
        file: "cookie-policy",
        title: { en: "Cookie Policy", sv: "Cookiepolicy" },
        description: {
            en: "The cookies and browser storage technologies the website uses, what they do and how to change your choice.",
            sv: "De kakor och den lagringsteknik i webbläsaren som webbplatsen använder, vad de gör och hur du ändrar ditt val.",
        },
    },
    {
        slug: "refunds",
        id: "STD-LEGAL-005",
        file: "refunds-and-cancellation",
        title: { en: "Refunds & Cancellation", sv: "Ångerrätt och avbokning" },
        description: {
            en: "Withdrawal rights, cancellations and refunds for consumers and business customers, and how to send a request.",
            sv: "Ångerrätt, avbokning och återbetalning för konsumenter och företagskunder, och hur du skickar en begäran.",
        },
    },
    {
        slug: "ai",
        id: "STD-LEGAL-006",
        file: "ai-usage-policy",
        title: { en: "AI Usage Policy", sv: "Policy för AI-användning" },
        description: {
            en: "How Stilledev uses artificial intelligence, how BudAI works, what is expected of users and which AI Act duties apply.",
            sv: "Hur Stilledev använder artificiell intelligens, hur BudAI fungerar, vad som förväntas av användare och vilka skyldigheter AI-förordningen medför.",
        },
    },
    {
        slug: "licensing",
        id: "STD-LEGAL-007",
        file: "intellectual-property",
        title: { en: "Intellectual Property & Licensing", sv: "Immateriella rättigheter och licensiering" },
        description: {
            en: "Who owns the code, designs, software and content created by Stilledev, how third-party licences work and how to report infringement.",
            sv: "Vem som äger kod, design, programvara och innehåll som skapas av Stilledev, hur tredjepartslicenser fungerar och hur du anmäler intrång.",
        },
    },
];

export const contentDocuments = documents.filter(doc => doc.file);

export function metadata(slug) {
    const entry = registry[slug];
    if (!entry) throw new Error(`No registry entry for legal document "${slug}"`);
    return entry;
}

export const STATUS_LABELS = {
    draft: { en: "Draft · not in force", sv: "Utkast · ej i kraft" },
    review: { en: "Under review", sv: "Under granskning" },
    approved: { en: "Approved", sv: "Godkänd" },
    published: { en: "In force", sv: "I kraft" },
};
