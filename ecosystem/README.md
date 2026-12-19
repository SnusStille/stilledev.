# Stilledev • BudAI, Automate och Scan

## Vercel

Det vanliga produktionsbygget kör ecosystem/build.mjs för att skapa klientfiler i dist/ecosystem och servermodulen ecosystem/runtime.mjs. Endast den privata lokala servern kan köra SQLite, lokala modeller och granskningsgalleriet. Starta aldrig den servern i produktion.

Använd samma servervariabler som Stilledev för SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, STILLEDEV_SESSION_SECRET, ANTHROPIC_API_KEY och ANTHROPIC_MODEL. Installera supabase/ecosystem.sql en gång i projektet med Studio-tabellerna. RLS och RPC-behörigheterna nekar direktåtkomst från webbläsaren. Produktionskoden använder webbplatsens lanseringsinställningar och kontrollerar åtkomst på nytt i /api/conversation. Konton är separata från Supabase Auth. Ägaren öppnar ärenden via /ecosystem/?console=1 med aktiv ägarsession och Devmode. Ärenden levereras till denna inkorg utan automatiskt mejl.

Skarpa betalningar och automatisk tilldelning av webbhotell är avstängda. Genomför kontroll av gallring, kostnadsgränser, e-postverifiering, kontoåterställning och villkor innan en kommersiell lansering.

## Betalningar i BudAI

I Vercel är testkassan tillgänglig för ägaren i Devmode med ett inloggat BudAI-konto. Plus och Pro använder två separata månadslänkar i sandlådan och webbplatsens publika planer visar exempelpriser. Business förbereder ett mejl till Oliver. Kunden granskar och skickar själv förfrågan. Ett pris och eventuell moms ska framgå av offerten.

- Servern använder `BUDAI_TEST_LINKS` med fälten `id`, `url` och `price` för varje plan samt `STRIPE_WEBHOOK_SECRET` för testhändelser till `https://www.stilledev.se/api/conversation?eco=webhook`. Sätt metadata `app=budai-owner-test` och `plan` på abonnemangen. För test i Devmode används Stripe Dashboard i sandlådan för att hantera och avsluta abonnemang.
- En orderreferens måste stämma med en order på servern. Bara signerade händelser för rätt betalningslänk, rätt betald faktura och aktiv prenumeration ger en testplan. Köparens återkomst från Stripe öppnar kontot och uppdaterar status. Konto utanför ägarläget får aldrig testplanen.

### Före första skarpa köpet

1. Kontrollera livekontots identitet, utbetalningskonto, priser, bokföring och momsstatus. Publicera korrekta säljvillkor, information om ångerrätt och integritetsinformation. De nuvarande köpvillkoren beskriver enbart tester. Kontrollera även att kontoinnehavaren kan bekräfta och återställa sin mejladress.
2. Skapa två fasta månadspriser i SEK för privatpersoner i livekontot. Aktivera kundportalen med uppsägning vid periodens slut, betalsätt och fakturor. Spara dess konfigurations-ID i `BUDAI_LIVE_PORTAL` i Vercel Production. Tillåt inga andra prisbyten eller rabattkoder innan de stöds av avstämningen.
3. I Stripe Workbench skapas en separat måladress `https://www.stilledev.se/api/conversation?eco=stripe-live`. Händelserna är `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created` och `radar.early_fraud_warning.created`.
4. Lägg in separata hemligheter i Vercel Production. Använd `BUDAI_LIVE_WEBHOOK_SECRET` för liveadressens signeringshemlighet och `BUDAI_LIVE_KEY` för en begränsad servernyckel med läsbehörighet för priser, abonnemang, fakturor, debiteringar och kundportalens konfiguration samt läs- och skrivbehörighet för kunder, Checkout Sessions och kundportalsessioner. Lägg aldrig in nycklar i Git eller klienten.
5. Sätt `BUDAI_LIVE_PRICES` till ett JSON-objekt med `Plus` och `Pro`, vardera med `id` för livepriset och `sek` för godkänt totalpris i hela kronor. `BUDAI_LIVE_TAX` kan vara `no_vat` vid bekräftat undantag för låg årsomsättning. Stripe anger då undantaget på abonnemangets fakturor. Använd `inclusive` för momsinkluderande Stripe-priser efter verifierad Stripe Tax-konfiguration. Kontrollera registreringar, produktklassificering och provberäkningar innan automatiska skatter används.
6. Produktionsbygget läser de båda priserna och portalens konfiguration via Stripes API. Loggen visar `BudAI Stripe checks · verified` när dessa kontroller går igenom. Kontrollen skapar inga kunder eller köp. Ett saknat värde eller underkänt test stoppar en begärd aktivering. Kontrollera även att nyckeln har skrivbehörigheterna ovan och att webhook, returflöde och uppsägning fungerar. Sätt `BUDAI_LIVE_SALES=enabled` först efter godkännande av skarpa köp och gör en ny produktionsdriftsättning. Pausa nyförsäljning genom att ta bort enbart denna flagga och driftsätta igen. Befintliga abonnemang behöver fortfarande hanteras och stämmas av. Återbetalningar, kortreklamationer och bedrägerivarningar kräver manuell uppföljning i Stripe och `billing-review`.

## Logga in med Google

BudAI använder OpenID Connect direkt med Google och sparar sessionen i samma kontolager som e-postinloggningen. Ingen klienthemlighet eller tjänstenyckel ska finnas i webbläsaren.

1. Skapa en webbklient i Google Auth Platform för Stilledev. Ange `https://www.stilledev.se/ecosystem/` som exakt omdirigeringsadress, inklusive avslutande snedstreck. Lägg bara till andra adresser som faktiskt används för inloggning. Begär endast `openid` och `email`.
2. Lägg till `GOOGLE_CLIENT_ID` och `GOOGLE_CLIENT_SECRET` som servervariabler i rätt Vercel-miljö. Distribuera om. Utan dem är Google-knappen avstängd. Använd separata autentiseringsuppgifter i testmiljön.
3. Prova registrering, utloggning, återinloggning, avbrutet flöde och radering med ett testkonto. Före lansering krävs även Devmode. Kontrollera samtyckesskärm, domän och integritetspolicy innan Google-klienten öppnas för allmänheten.

En inloggning som påbörjas i en flik gäller i tio minuter. En ny inloggning ersätter den gamla begäran i samma session. BudAI kopplar aldrig automatiskt ihop ett lösenordskonto med ett Google-konto utifrån samma e-postadress. Ett Google-konto kan raderas inom fem minuter efter inloggning genom att bekräfta adressen. Klienten sparar inga Google-token.

## Privat utveckling

Projekt 01 BudAI, 03 Automate och 04 Scan ligger bakom en separat lokal server. Quick Fixes är kvar som 02. Använd bara testuppgifter. Servern med `--review` simulerar en öppnad sajt. Kör den endast på en privat dator eller bakom molndatorns inloggade förhandsvisning. Exponera aldrig porten direkt mot internet.

## Start

Använd Node 24, projektets vanliga byggberoenden och en separat Python-miljö för den lokala modellen. Kör från roten i Stilledev.

```sh
npm ci --prefix ecosystem
VITE_STILLE_ECOSYSTEM=development sh scripts/build-site.sh
mkdir -p ecosystem/.data
chmod 700 ecosystem/.data
npm test --prefix ecosystem
```

Skapa `ecosystem/.data/preview.env` med läsrättighet endast för ägaren. Befintliga miljövariabler har företräde. Använd en egen slumpnyckel från `openssl rand -hex 32` som `ECO_OWNER_KEY`. Använd aldrig produktionsnycklar. Starta från roten med följande kommando efter konfiguration.

```sh
node scripts/preview.mjs 3000 --review --ecosystem
```

Öppna http://localhost:3000/ecosystem/review för bilder, kostnadsantaganden, testgränser och länkar. Gå till `/work/budai`, `/work/automate` eller `/work/scan` för att börja i Labs. Ägarvyn finns på `/ecosystem/?console=1`. Administratörsbehörigheten kontrolleras på servern. Inställningar, provkonton, meddelanden och lokala ärenden sparas i SQLite under `.data`. Varken privata data, nycklar eller modellvikter ingår i Git.

## Modell och tjänster

- Lokal modell kräver `BUDAI_GGUF` som absolut sökväg till en betrodd modellfil och vid behov `BUDAI_PYTHON` till Python i modellens virtuella miljö. Testat med Python 3.12, llama-cpp-python 0.3.38 och Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF, filen qwen2.5-coder-0.5b-instruct-q4_k_m.gguf. Installera exempelvis med `python -m pip install llama-cpp-python==0.3.38` i den miljön. Verifiera vikter och licens före användning. Chatten strömmar svar. Build tolkar en avgränsad specifikation och skapar redigerbar HTML och CSS i en isolerad förhandsvisning.
- Anthropic är valfritt. Ange `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` och vid behov `ANTHROPIC_MODEL_DEEP`. Kontrollera modellval, kostnadsgränser och datahantering innan några uppgifter lämnar datorn.
- Scan läser offentliga webbsidor passivt. En privat proxy kräver separat konfiguration. Molnversionen använder `ECO_CURATED_PROXY=1`, `HTTPS_PROXY` och `ECO_PROXY_CA` med en kort lista godkända domäner. `PAGESPEED_KEY` är valfri. HTML-kontroller ersätter inte en mobil genomgång eller ett säkerhetstest.
- Ärenden stannar lokalt som standard. Använd endast en isolerad utvecklingsdatabas med befintligt Studio-schema och funktionen stille_submit för att prova extern leverans. Ange då `ECO_DELIVERY=development`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. För provmejl krävs dessutom `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` och en kontrollerad testmottagare i `ECO_REVIEW_EMAIL`.
- Stripe kräver `STRIPE_SECRET_KEY` i testläge, `STRIPE_WEBHOOK_SECRET`, testpriser i SEK för månad och år, aktiverad kundportal och testhändelser till `/ecosystem/api/webhook`. Lägg in pris-ID och belopp i ägarvyn innan du slår på testkassan. Använd lokal vidarebefordran med Stripe CLI. Gör ett riktigt testköp hos Stripe och kontrollera förnyelse, nekad betalning, uppsägning och återbetalning i testläget. En retur från kassan ger aldrig i sig åtkomst.
- HostHuset behöver bekräfta kundrabatt, koder, provision, underlag, giltighet, återbetalningar och villkoren för tre månaders webbhotell. Kontrollera API eller manuell rapportering med partnern. Ingen ersättning för utbytesavtal. Aktivera ingenting innan villkoren finns skriftligt.

## Kvar före kommersiell lansering

Verifiera Google-inloggning med riktig OAuth-klient, återställning och e-postbekräftelse, produktionslagring, gallring, åtkomstisolering och kvoter över flera instanser. Granska kundvillkor, moms, ångerrätt, personuppgiftsbiträden och prissättning. Testa en större modell med riktiga arbetsuppgifter och mät svarstid och faktisk kostnad. Kontrollera tillgänglighet på fysiska enheter. Slutför tester mot tjänsternas sandlådor. Separat beslut krävs för publicering, betalningar och partneraktivering.
