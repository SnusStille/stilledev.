# Beställningar och kundfakturor

I [Orders](https://www.stilledev.se/admin#orders) kan du skapa en order direkt eller välja **New order** på ett kundprojekt i inkorgen. En kund kan ha flera beställningar. Använd **Duplicate** för en ny etapp, ändra raderna och kontrollera alltid kund och belopp igen. Varje order får ett eget SD-nummer. Stripe tilldelar ett separat fakturanummer när fakturan utfärdas.

1. Ange uppdrag, kund, e-post, vid behov svensk fakturaadress och kundens referens. Sätt ett slutpris i kronor per enhet, antal och betalningstid. Totalsumman räknas om på servern i öre. Det går att ha 1–12 rader, 1–90 dagars betalningstid och en totalsumma mellan 3 och 999 999,99 kr.
2. **Save draft** sparar i Supabase. **Copy estimate** kopierar ett preliminärt prisförslag på svenska. Intern anteckning stannar i admin. Skicka ett färdigt erbjudande och dokumentera kundens godkännande separat.
3. Kontrollera momsgrund, fakturauppgifter och att uppdraget är avtalat. **Create Stripe draft** låser priset och skapar en kund samt en faktura i Stripe. En ny kundpost per beställning isolerar priser, saldo och tidigare abonnemang. Automatiska utskick och automatisk debitering är avstängda.
4. Granska fakturan och företagets obligatoriska uppgifter i Stripe före **Issue invoice**. Steget skapar en betalbar faktura efter en andra bekräftelse. Dela betalningslänk eller PDF endast med kunden. En äldre länk kan behöva hämtas på nytt via **Sync Stripe** eller Stripe Dashboard.
5. Leveransstatus väljer du själv. Betalstatus hämtas från Stripe. Verifierade händelser för betald faktura och misslyckad betalning hämtar den aktuella fakturan på nytt. Använd **Sync Stripe** efter manuell ändring. Hantera makuleringar, kreditnotor, återbetalningar och tvister i Stripe. Betald beskriver den ursprungliga fakturan och summerar inte eventuella återbetalningar.

## Installation

Kör migreringarna i ordning i ett projekt där tabellen `public.stille_projects` redan finns. På den befintliga Stilledev-installationen är båda redan applicerade.

- [Beställningar och åtkomst](../supabase/migrations/20261230090000_studio_orders.sql)
- [Fakturaadress och referens](../supabase/migrations/20270102120000_order_billing_address.sql)

Endast ägarens inloggade session från samma ursprung når orderfunktionerna. RLS är aktiverat, vanliga klienter saknar tabellbehörigheter och serverrollen har endast SELECT, INSERT och UPDATE. Håll kunduppgifter borta från loggar och delade bilder.

## Stripe

Använd en begränsad servernyckel i `STUDIO_INVOICE_KEY` med läs- och skrivbehörighet för kunder, fakturor och fakturarader. Inkluderad moms kräver även läsbehörighet för momssatser. Använd ett separat testprojekt med `rk_test_` utanför produktion. I Vercel Production krävs `rk_live_` från rätt konto samt `BUDAI_LIVE_WEBHOOK_SECRET`. Den befintliga `BUDAI_LIVE_KEY` används i produktion om separat nyckel saknas. Kontrollera dess behörigheter om Stripe nekar skrivning. Lägg aldrig nycklar i webbläsaren.

Den befintliga adressen `/api/conversation?eco=stripe-live` tar emot signerade `invoice.paid` och `invoice.payment_failed`. Testmiljön använder manuell synk. BudAI-abonnemang har [separat konfiguration](../ecosystem/README.md) och aktiveras inte genom en kundfaktura.

### Moms

`STUDIO_INVOICE_TAX` styr uppdragen. Om värdet saknas används `BUDAI_LIVE_TAX`.

- Utan något av värdena måste ägaren uttryckligen bekräfta undantaget för låg årsomsättning för den enskilda beställningen i admin. Vid osäkerhet, behåll utkastet och kontrollera med redovisningsansvarig.
- `no_vat` gäller bara vid bekräftat undantag för låg årsomsättning. Stripe får då en fakturatext om undantaget.
- `inclusive` kräver `STUDIO_VAT_RATE` med ID för en aktiv svensk momssats på 25 % som ingår i priserna. Kontrollera först att företagets registrering, säljaruppgifter i Stripe och publicerade köpvillkor stämmer.
- `off` stänger nya Stripe-utkast och utfärdande. Befintliga betalningar kan följas upp.

### Avbrutet försök

Läs om ordern och försök igen på samma order. Stripe-anropen har unika nycklar för varje steg. Efter 23 timmar stoppas automatisk återkörning av ofullständiga försök. Kontrollera då den ursprungliga fakturan i Stripe med orderns nummer och metadata. Skapa ingen ersättning förrän det står klart att den tidigare fakturan inte kan betalas.
