const email = '<a href="mailto:info@stilledev.se">info@stilledev.se</a>';
const hostPolicy = '<a href="https://vercel.com/legal/privacy-policy">Vercel</a>';
const authority = '<a href="https://www.imy.se/en/">Swedish Authority for Privacy Protection (IMY)</a>';
const authoritySv = '<a href="https://www.imy.se/">Integritetsskyddsmyndigheten (IMY)</a>';
const labels = (en, sv) => ({ en, sv });
const updated = "2026-12-10"; // Date shown on the existing published Privacy Notice.

export const documents = [
    {
        slug: "terms",
        title: labels("Terms of Service", "Användarvillkor"),
        description: labels("Terms for using Stilledev’s services.", "Villkor för användning av Stilledevs tjänster."),
        inquiry: labels("For terms that apply to a specific service or project, contact Stilledev.", "Kontakta Stilledev för villkoren som gäller en viss tjänst eller ett visst projekt."),
    },
    {
        slug: "purchase",
        title: labels("Terms of Purchase", "Köpvillkor"),
        description: labels("Information about buying products and services.", "Information om köp av produkter och tjänster."),
        inquiry: labels("For questions about an offer, an order or the terms of a purchase, contact Stilledev.", "Kontakta Stilledev om du har frågor om en offert, en beställning eller villkoren för ett köp."),
    },
    {
        slug: "privacy",
        title: labels("Privacy Policy", "Integritetspolicy"),
        description: labels("How we handle personal data and how to exercise your rights.", "Hur vi hanterar personuppgifter och hur du utövar dina rättigheter."),
        updated,
        effective: null,
        sections: {
            en: [
                ["controller", "Who is responsible", [
                    `Oliver Stille, operating as Stilledev EF in Gothenburg, Sweden, is the controller for the personal data described here. Email ${email} for privacy questions or requests.`,
                ]],
                ["website", "When you visit", [
                    "Vercel receives technical request data such as your IP address, browser headers and the page you request. This is used to deliver pages, diagnose errors and protect the site. Stilledev EF relies on its legitimate interest in running a reliable and secure website.",
                    "The website has no analytics or advertising tags. Your browser choice and remembered sound setting stay in the browser and are read by the site on that device.",
                ]],
                ["browser-storage", "Cookies and browser storage", [
                    'The <a href="/legal/cookies">Cookie Policy</a> explains which information the site stores in your browser and how to change your choice.',
                ]],
                ["email", "When you email us", [
                    "We use your email address and any details you send to answer your inquiry and follow up on it. The legal basis is our legitimate interest in responding, or taking steps at your request before entering a contract. We keep correspondence while it is needed for those purposes and for any applicable legal obligations.",
                ]],
                ["budai", "Messages and BudAI", [
                    "The private form sends your name, reply address and message to Oliver by email through Resend when delivery is enabled. Otherwise, you can open a prefilled message in your own email app. Its purpose and legal basis are the same as when you email us directly.",
                    "If you choose BudAI, your question is sent to Anthropic to generate a reply when the service is enabled. If the AI service is unavailable, the studio guide answers basic questions locally in your browser. Use the private channel for personal inquiries and leave sensitive details out of AI questions. BudAI answers may contain mistakes.",
                ]],
                ["providers", "Service providers and external links", [
                    `Our hosting and email providers process the information needed to deliver their services. See the privacy policy of ${hostPolicy} for how it handles data on its platform. Links to other websites in the portfolio are governed by those sites’ own privacy notices.`,
                ]],
                ["gdpr", "GDPR and international transfers", [
                    "The EU General Data Protection Regulation (GDPR) applies to the personal data described here. The legal basis depends on why we need the data. We rely on legitimate interests to operate the site and handle general enquiries, on steps you request before a contract for relevant project enquiries, and on consent for the optional sound setting.",
                    "Some providers may handle data outside the European Economic Area. Where the GDPR’s international transfer rules apply, transfers require an applicable safeguard or another permitted mechanism. Contact us for details about a particular service or transfer.",
                ]],
                ["rights", "Your rights", [
                    "Where applicable, you can request access, correction, erasure, restriction or a copy of your data in a portable format. You can also object to processing based on legitimate interests and withdraw consent for the optional sound setting at any time.",
                    `Tell us which right you want to exercise and any details that help us identify the relevant correspondence. We generally respond within one month under the GDPR. You can also complain to the ${authority}.`,
                ]],
            ],
            sv: [
                ["controller", "Vem är personuppgiftsansvarig?", [
                    `Oliver Stille, som driver Stilledev EF i Göteborg, är personuppgiftsansvarig för de uppgifter som beskrivs här. Mejla ${email} vid frågor eller för att utöva dina rättigheter.`,
                ]],
                ["website", "När du besöker webbplatsen", [
                    "Vercel tar emot tekniska uppgifter som din IP-adress, webbläsarens HTTP-huvuden och vilken sida du begär. Uppgifterna används för att leverera sidor, felsöka och skydda webbplatsen. Stilledev EF stödjer behandlingen på sitt berättigade intresse av att driva en tillförlitlig och säker webbplats.",
                    "Webbplatsen har inga analys- eller annonstaggar. Ditt val och en eventuellt sparad ljudinställning stannar i webbläsaren och läses av webbplatsen på den enheten.",
                ]],
                ["browser-storage", "Kakor och webbläsarlagring", [
                    '<a href="/legal/sv/cookies">Cookiepolicyn</a> beskriver vilka uppgifter webbplatsen lagrar i din webbläsare och hur du ändrar ditt val.',
                ]],
                ["email", "När du mejlar oss", [
                    "Vi använder din e-postadress och de uppgifter du skickar för att svara på och följa upp din förfrågan. Den rättsliga grunden är vårt berättigade intresse av att svara eller att vidta åtgärder på din begäran innan ett avtal ingås. Vi sparar korrespondensen så länge den behövs för dessa ändamål och för eventuella rättsliga skyldigheter.",
                ]],
                ["budai", "Meddelanden och BudAI", [
                    "Om e-postfunktionen är aktiverad skickar det privata formuläret ditt namn, din svarsadress och ditt meddelande till Oliver via Resend. I annat fall kan du öppna ett förifyllt meddelande i ditt eget e-postprogram. Ändamålet och den rättsliga grunden är desamma som när du mejlar oss direkt.",
                    "Om du väljer BudAI skickas din fråga till Anthropic för att generera ett svar när tjänsten är aktiverad. Om AI-tjänsten inte är tillgänglig svarar studioguiden på enklare frågor lokalt i din webbläsare. Använd den privata kanalen för personliga ärenden och utelämna känsliga uppgifter i frågor till AI. BudAI kan ge felaktiga svar.",
                ]],
                ["providers", "Tjänsteleverantörer och externa länkar", [
                    `Våra leverantörer av webbhotell och e-post behandlar det som behövs för att leverera sina tjänster. Läs integritetspolicyn för ${hostPolicy} för information om hur uppgifter hanteras på deras plattform. Externa webbplatser i portföljen omfattas av sina egna integritetspolicyer.`,
                ]],
                ["gdpr", "GDPR och internationella överföringar", [
                    "EU:s dataskyddsförordning (GDPR) gäller för de personuppgifter som beskrivs här. Rättslig grund beror på ändamålet. Vi stödjer oss på berättigat intresse för drift och allmänna frågor, på åtgärder som du begär inför ett avtal för relevanta projektförfrågningar och på samtycke för den frivilliga ljudinställningen.",
                    "Vissa leverantörer kan behandla uppgifter utanför Europeiska ekonomiska samarbetsområdet (EES). När GDPR:s regler för internationella överföringar gäller krävs en tillämplig skyddsåtgärd eller en annan tillåten mekanism. Kontakta oss för information om en viss tjänst eller överföring.",
                ]],
                ["rights", "Dina rättigheter", [
                    "När det är tillämpligt kan du begära tillgång till, rättelse eller radering av uppgifter, begränsning av behandling eller en kopia av uppgifterna i ett portabelt format. Du kan också invända mot behandling som bygger på berättigat intresse och när som helst återkalla samtycket till den frivilliga ljudinställningen.",
                    `Ange vilken rättighet du vill utöva och det som hjälper oss att hitta relevant korrespondens. Enligt GDPR svarar vi normalt inom en månad. Du kan även lämna klagomål till ${authoritySv}.`,
                ]],
            ],
        },
    },
    {
        slug: "cookies",
        title: labels("Cookie Policy", "Cookiepolicy"),
        description: labels("Browser storage, audio preferences and how to change your choice.", "Webbläsarlagring, ljudinställningar och hur du ändrar ditt val."),
        updated,
        effective: null,
        sections: {
            en: [
                ["browser-storage", "What the site stores", [
                    "The site uses browser storage to save your choice. The website has no analytics or advertising tags. You can play and mute sound whichever option you choose. If sound is enabled, playback can start after your first interaction with the site. You can also use the music control. An explicit mute applies within the current tab.",
                ]],
                ["your-choice", "Your choices", [
                    "<strong>Reject cookies · Essential only.</strong> Saves your choice. The site does not keep a sound preference for future visits.",
                    "<strong>Accept cookies · Remember sound setting.</strong> With your consent, the site also saves whether you muted the sound and can keep your playback position in the current tab. Choosing Reject cookies again removes the saved sound preference.",
                ]],
                ["duration", "How long your choice lasts", [
                    "The choice and any saved sound setting are valid for 180 days from your last confirmation. They are cleared when you next visit after that period. You can change your choice at any time in Cookie settings or clear site data through your browser.",
                ]],
            ],
            sv: [
                ["browser-storage", "Vad webbplatsen lagrar", [
                    "Webbplatsen använder lagring i webbläsaren för att spara ditt val. Webbplatsen har inga analys- eller annonstaggar. Du kan spela upp eller stänga av ljudet oavsett vilket alternativ du väljer. Om ljudet är på kan uppspelningen starta första gången du använder sidan. Du kan också styra ljudet via musikreglaget. När du aktivt stänger av ljudet gäller det i den aktuella fliken.",
                ]],
                ["your-choice", "Dina alternativ", [
                    "<strong>Avvisa kakor · Endast nödvändiga.</strong> Sparar ditt val. Webbplatsen sparar ingen ljudinställning inför framtida besök.",
                    "<strong>Acceptera kakor · Kom ihåg ljudinställningen.</strong> Med ditt samtycke sparar webbplatsen även om du har stängt av ljudet och kan spara uppspelningspositionen i den aktuella fliken. Om du väljer Avvisa kakor igen tas den sparade ljudinställningen bort.",
                ]],
                ["duration", "Hur länge valet gäller", [
                    "Valet och en eventuellt sparad ljudinställning gäller i 180 dagar från din senaste bekräftelse. De tas bort vid nästa besök efter att perioden har löpt ut. Du kan när som helst ändra ditt val under Cookieinställningar eller rensa webbplatsdata i din webbläsare.",
                ]],
            ],
        },
    },
    {
        slug: "refunds",
        title: labels("Refunds & Cancellation", "Återbetalning och avbokning"),
        description: labels("Help with cancellations, withdrawals and refunds.", "Hjälp med avbokningar, ånger och återbetalningar."),
        inquiry: labels("For a cancellation, a withdrawal or a refund inquiry, contact Stilledev and include the relevant order or agreement reference if you have one.", "Kontakta Stilledev för att avboka, meddela att du ångrar ett köp eller fråga om återbetalning. Ange order- eller avtalsreferens om du har en."),
    },
    {
        slug: "ai",
        title: labels("AI Usage Policy", "Policy för AI-användning"),
        description: labels("Information about BudAI and the use of AI.", "Information om BudAI och användningen av AI."),
        inquiry: labels('For how BudAI handles personal data, see the <a href="/legal/privacy#budai">Privacy Policy</a>. Contact Stilledev with other AI-related questions.', 'Information om hur BudAI hanterar personuppgifter finns i <a href="/legal/sv/privacy#budai">integritetspolicyn</a>. Kontakta Stilledev om du har andra frågor om AI.'),
    },
    {
        slug: "licensing",
        title: labels("Intellectual Property & Licensing", "Immateriella rättigheter och licenser"),
        description: labels("Permissions, usage rights and licensing inquiries.", "Tillstånd, användningsrätt och licensfrågor."),
        inquiry: labels("For usage rights or permission to reuse materials from a project or product, contact Stilledev and describe the materials and intended use.", "Kontakta Stilledev för frågor om användningsrätt eller tillstånd att återanvända material från ett projekt eller en produkt. Beskriv materialet och hur du vill använda det."),
    },
];
