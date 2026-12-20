# Integritetspolicy

Den här policyn förklarar hur Stilledev behandlar personuppgifter. Den omfattar webbplatsen, assistenten BudAI, meddelanden du skickar till oss och det arbete vi utför för kunder. Den beskriver vad som faktiskt händer i den nuvarande versionen; när något är planerat men ännu inte byggt säger vi det.

<!-- id: controller -->
## 1. Vem som ansvarar

Personuppgiftsansvarig för den behandling som beskrivs här är:

Stilledev — Oliver Stille, enskild firma i Göteborg. Organisationsnummer 021206-5254. Ej momsregistrerad.
Kontakt i integritetsfrågor: info@stilledev.se, med "Integritet" i ämnesraden.

Något särskilt dataskyddsombud har inte utsetts. Integritetsfrågor går till adressen ovan och besvaras av den som ansvarar för behandlingen.

<!-- id: scope -->
## 2. Policyns omfattning

Policyn omfattar personuppgifter som behandlas när du:

- besöker stilledev.se eller läser våra juridiska dokument;
- använder BudAI eller en annan interaktiv funktion på webbplatsen;
- skickar ett meddelande via formuläret för privata meddelanden eller via e-post;
- frågar om, beställer eller tar emot tjänster;
- är kontaktperson för en kund, leverantör eller samarbetspartner;
- besöker våra publika profilsidor.

Den omfattar inte tredjepartssidor som vi länkar till, eller en kunds egen behandling av personuppgifter i ett system som vi byggt åt kunden. I det senare fallet är kunden normalt personuppgiftsansvarig och vi personuppgiftsbiträde enligt ett separat personuppgiftsbiträdesavtal.

<!-- id: website -->
## 3. När du besöker webbplatsen

Vercel tillhandahåller webbplatsen och dess serverfunktioner. Våra egna tjänster behandlar tekniska anrop och räknar användning av funktioner. Vi använder nödvändiga sessionskakor för skyddad åtkomst, BudAI och projektutkast. Läs om lagring i webbläsaren i cookiepolicyn.

Det som oundvikligen behandlas när en webbplats besöks:

| Uppgift | Varför | Rättslig grund |
| --- | --- | --- |
| IP-adress, begärd URL, tidpunkt, användaragent, HTTP-status | För att leverera sidan och hålla tjänsten säker | Berättigat intresse (art. 6.1 f GDPR) av att driva en säker webbplats |
| Säkerhets- och missbruksdata i driftplattformen | För att upptäcka attacker och missbruk | Berättigat intresse, och rättsliga skyldigheter när de gäller |

Driftleverantören behandlar tekniska loggar som vårt personuppgiftsbiträde. Hur länge loggar sparas styrs av leverantörens konfiguration och används inte av oss för att bygga profiler av besökare.

Vi försöker inte identifiera enskilda besökare utifrån dessa loggar.

<!-- id: storage -->
## 4. Lagring i webbläsaren och dina val

Webbplatsen sparar en liten mängd information i din webbläsare för att komma ihåg en inställning. Den sparar inga annonsidentifierare eller identifierare som används över flera webbplatser.

| Lagring | Namn | Syfte | Livslängd |
| --- | --- | --- | --- |
| localStorage | `stilledev.preferences` | Kommer ihåg om du bett oss minnas ljudinställningen och vilken inställning det är | 180 dagar, tas sedan bort automatiskt |
| sessionStorage | `stilledev.session-muted` | Håller ljudet avstängt under den aktuella sessionen | Tills fliken stängs |
| sessionStorage | `stilledev.music-position:*` | Återupptar bakgrundsmusiken på samma punkt inom en session | Tills fliken stängs |
| sessionStorage | `stilledev.music-handoff` | För musiktillståndet mellan webbplatsens sidor | Tills fliken stängs |
| sessionStorage | `stilledev.bug.*` | Sparar om Bug är synlig eller i tyst läge. Med valfri lagring sparas även senaste landningssida och skämt. | Tills fliken stängs |

Inställningen skrivs först när du gör ett val i cookiepanelen. Avvisar du kakor fungerar webbplatsen fortfarande; det är bara bekvämligheten med en ihågkommen ljudinställning som försvinner. Du kan när som helst ändra eller återkalla ditt val via knappen "Öppna cookieinställningar" i avsnitt 7 i cookiepolicyn, som också erbjuder "Ångra mitt val".

Ljudinställningen är en funktionell preferens, inte en spårningsidentifierare. Den kombineras inte med andra uppgifter för att profilera dig.

<!-- id: budai -->
## 5. BudAI och AI-assistenten

**BudAI-arbetsytan.** Sessionskakan __Host-eco_sid håller dig inloggad i högst ett dygn. På webbplatsen lagrar vi e-postadress, en saltad lösenordshash för konton med e-postinloggning, samtal och projekt i Supabase. Vi använder uppgifterna för att leverera din tjänst. Gästsessionen löper ut efter ett dygn. Samtal på ditt konto finns kvar tills du raderar dem eller kontot. För att besvara en fråga behandlar Anthropic de senaste meddelandena, eventuella bilagor och relevant projektinformation. Undvik hemligheter och känsliga personuppgifter. Den separata lokala utvecklingsmiljön använder i stället eco_sid, lokal lagring och en lokalt körd modell när den valts.

**Google-inloggning.** När valet är tillgängligt kan du frivilligt logga in hos Google. Google får tekniska anslutningsuppgifter och ser att du använder BudAI. Vi kontrollerar svaret och lagrar din verifierade e-postadress och Googles kontoidentifierare för inloggning och kontosäkerhet tills du raderar kontot. Vi sparar inte Googles åtkomsttoken. BudAI skickar inga samtal till Google vid inloggningen.

**Launch Check.** Dina markeringar och ditt datum behandlas i webbläsaren. Filer du laddar ned stannar hos dig. Om du öppnar en fråga i BudAI fylls projekttyp och valt steg i lokalt. Du skickar själv frågan.

Scan hämtar en offentlig sida och ett urval av interna länkar. Använd bara sidor du får kontrollera. Frågeparametrar tas bort. Webbplatsen och eventuell nätverksproxy ser anropen. Om PageSpeed är aktiverat får även Google adressen. En fristående rapport löper ut efter en timme. Diskuterar du den med BudAI ingår den också i det samtalet. Först när du bekräftar en separat förfrågan delar du det valda samtalet, rapporten, dina krav, kontaktuppgifterna och AI-sammanfattningen med studion. Förfrågningar och användningsposter gallras automatiskt efter 90 dagar. Om du väljer att jämföra mätningar sparas webbadress, kontrollnamn, tider och storlek i fliken tills du tar bort referensen eller stänger fliken. Att radera chatten återkallar inte en inskickad förfrågan. Kontakta oss för att få den borttagen.

HostHuset är vår valfria partner för webbhotell och infrastruktur. När du följer en länk ansluter du till leverantören. BudAI kan räkna klicket utan att skicka med din chatt. En hänvisning kan ge provision. Hosting kräver ett separat avtal. Priserna i BudAI är exempel. Abonnemang och betalningar är avstängda. Vi informerar om betalningsuppgifter och betalningsleverantör innan det går att köpa tjänsten.

BudAI är Stilledevs egen AI-arbetsyta och produkt. För att skapa svar och förslag till projektbeskrivningar skickas det valda meddelandet, eventuella bilagor och relevant sammanhang via en funktion hos Stilledev till Anthropic, som för närvarande tillhandahåller den underliggande språkmodellen. BudAI har ett eget gränssnitt och en egen tjänst; den är inte en annan leverantörs varumärkesassistent. Leverantören anges här av transparensskäl. Svaret returneras till din arbetsyta.

| Vad som behandlas | Varför | Rättslig grund |
| --- | --- | --- |
| Meddelandet du skriver | För att skapa ett svar | Berättigat intresse (art. 6.1 f) av att erbjuda en informativ assistent, eller samtycke när du väljer att använda den |
| En hashad form av din IP-adress som hålls i minnet | För att begränsa antalet anrop och förhindra missbruk | Berättigat intresse av att skydda tjänsten |

Saker du bör känna till innan du skriver:

- Skriv inte in personuppgifter, konfidentiell affärsinformation, inloggningsuppgifter eller sådant du inte skulle skriva i ett vanligt mejl till en främling.
- Funktionen håller en räknare kopplad till en hash av din IP-adress i serverns minne under det aktuella tidsfönstret. Den skriver ingen egen meddelandelogg.
- Meddelandet överförs till Anthropic för behandling. Anthropics affärsvillkor anger att kundindata inte används för att träna deras modeller, att kunden behåller äganderätten till indata och utdata och att API-data raderas inom 30 dagar, med undantag som anges för bland annat missbruksbekämpning och rättsliga skyldigheter. Dessa åtaganden är Anthropics egna, beskrivs i deras villkor och kan ändras; de är inte ett löfte från oss om en leverantörs interna processer.
- Om AI-leverantören inte är konfigurerad eller inte är tillgänglig använder webbplatsen en lokal guide som svarar utifrån en fast uppsättning fakta om studion i din webbläsare. I det läget lämnar inget meddelande din enhet.
- Assistenten är instruerad att inte hitta på priser, åtaganden eller identiteter och att säga till när den är osäker. Det är en språkmodell och kan ändå ha fel. Förlita dig inte på den för juridiska, ekonomiska eller säkerhetskritiska frågor.

<!-- id: messages -->
## 6. När du kontaktar oss

Om du använder formuläret för privata meddelanden samlar vi in ditt namn, din e-postadress och ditt meddelande. Meddelandet levereras till oss via e-post genom Resend, en leverantör av e-postleverans.

| Uppgift | Varför | Rättslig grund | Lagringstid |
| --- | --- | --- | --- |
| Namn, e-post, meddelande | För att svara dig och hålla en förteckning över samtalet | Berättigat intresse av att besvara förfrågningar; samtycke när du väljer att skicka det | Så länge som behövs för att hantera ärendet, därefter normalt upp till 24 månader för korrespondens som inte ingår i en kundrelation |
| E-postkorrespondens | För att hantera relationen och eventuellt avtal | Avtalets fullgörande, eller berättigat intresse | Som ovan, eller den tid bokföringslagen kräver när korrespondensen ingår i en affärstransaktion |

Vi använder inte ditt meddelande för marknadsföring. Vi lägger inte till dig i något nyhetsbrev. Vi säljer inte kontaktuppgifter.

<!-- id: projects -->
## 7. Kunder, leverantörer och projektkontakter

När du är involverad i ett projekt — som kundkontakt, leverantör, underleverantör eller godkännare — behandlar vi ditt namn, din roll, din arbetsgivare, dina arbetskontaktuppgifter och den korrespondens som hör till projektet.

Syftet är att planera, leverera och dokumentera arbetet, hantera åtkomst till system och fullgöra avtalsmässiga och rättsliga skyldigheter. Den rättsliga grunden är fullgörande av avtal eller åtgärder före avtal, berättigat intresse av att driva verksamheten samt rättslig skyldighet när bokförings- eller skattelagstiftning kräver att uppgifter sparas.

Projektdokumentation som innehåller personuppgifter sparas under projektet och den tid som krävs för garantier, tvister och bokföring. Uppgifter som ska sparas enligt bokföringslagen (1999:1078) bevaras i sju år efter utgången av det kalenderår då räkenskapsåret avslutades och lagras inom EU/EES.

<!-- id: invoicing -->
## 8. Fakturor och bokföring

När du köper något av oss behandlar vi de uppgifter som behövs för att fakturera dig och föra lagstadgad bokföring: namn, företag, adress, organisationsnummer eller personnummer när det krävs, e-post, vad som köpts och belopp.

Den rättsliga grunden är rättslig skyldighet (art. 6.1 c GDPR) enligt bokförings- och skattelagstiftning samt fullgörande av avtal. Räkenskapsinformation sparas i sju år enligt bokföringslagen och lagras inom EU/EES. Denna skyldighet har företräde framför begäran om radering för de uppgifter den omfattar.

<!-- id: ai-in-projects -->
## 9. AI i kundprojekt

När vi använder AI-verktyg i kundarbete informeras kunden i erbjudandet eller under projektet. Reglerna beror på uppgifterna:

- Inga kundrelaterade personuppgifter förs in i en publik eller konsumentinriktad AI-tjänst.
- Om ett projekt kräver AI-behandling av personuppgifter använder vi ett företags-API, dokumenterar behandlingen i personuppgiftsbiträdesavtalet och bedömer om en överföring eller en bedömning av överföringens effekter krävs.
- Utdata som ska publiceras eller användas i ett beslut som påverkar människor granskas av en människa före användning.

Vår allmänna hållning till AI, inklusive de skyldigheter AI-förordningen lägger på oss, finns i policyn för AI-användning.

<!-- id: recipients -->
## 10. Vem som tar emot personuppgifter

Vi håller antalet mottagare litet. Kategorierna är:

| Mottagare | Vad de tar emot | Roll |
| --- | --- | --- |
| Vercel | Drift, tekniska loggar, förfrågningsdata | Personuppgiftsbiträde |
| Resend | Namn, e-postadress och innehåll i meddelanden som skickas via kontaktformuläret | Personuppgiftsbiträde |
| Google | Kontoidentifierare och verifierad e-post vid valfri Google-inloggning | Självständig personuppgiftsansvarig för sin inloggningstjänst |
| Anthropic | Meddelandetext som skickas till BudAI | Personuppgiftsbiträde, eller självständigt ansvarig för sin egen säkerhetsverksamhet enligt sina villkor |
| E-postleverantör | Korrespondens som skickas till och från info@stilledev.se | Personuppgiftsbiträde |
| Redovisningsbyrå och ekonomisystem | Faktura- och bokföringsuppgifter | Personuppgiftsbiträde eller självständigt ansvarig enligt yrkesmässiga skyldigheter |
| Myndigheter, domstolar och rådgivare | Endast vad som krävs eller är nödvändigt i ett rättsligt ärende | Självständigt ansvarig, eller mottagare på rättslig grund |

Vi säljer inte personuppgifter. Vi delar dem inte i marknadsföringssyfte. En aktuell förteckning över personuppgiftsbiträden finns internt och kan lämnas på begäran.

<!-- id: transfers -->
## 11. Överföring utanför EU/EES

Vår egen verksamhet och våra bokföringsuppgifter finns i Sverige. Vissa tjänsteleverantörer behandlar uppgifter utanför EU/EES, framför allt i USA. När det sker bygger överföringen på ett beslut om adekvat skyddsnivå, såsom EU–US Data Privacy Framework när leverantören är certifierad, eller på EU-kommissionens standardavtalsklausuler tillsammans med kompletterande skyddsåtgärder.

Anthropic anger att deras kommersiella API för EES-kunder drivs av Anthropic Ireland Limited och att uppgifter behandlas enligt deras personuppgiftsbilaga. Vercel och Resend publicerar sina egna överföringsmekanismer i sina personuppgiftsavtal. Du kan fråga oss om skyddsåtgärderna för en viss leverantör.

<!-- id: retention -->
## 12. Hur länge uppgifter sparas

Vi sparar personuppgifter bara så länge som de behövs för det syfte de samlades in för, eller så länge lagen kräver.

- Meddelanden som inte ingår i en kundrelation: normalt upp till 24 månader efter att samtalet avslutats.
- Korrespondens och dokumentation i kundprojekt: under projektet och den garanti- och tvistetid som följer, samt eventuell tid som lagen kräver.
- Fakturor och räkenskapsinformation: sju år efter utgången av det kalenderår då räkenskapsåret avslutades.
- Serverloggar hos driftleverantören: enligt leverantörens konfigurerade lagringstid.
- Räknare för AI-anrop: hålls i minnet under tidsfönstret och släpps sedan.

När en lagringstid går ut raderas uppgifterna eller anonymiseras oåterkalleligt.

<!-- id: your-rights -->
## 13. Dina rättigheter

Enligt GDPR har du rätt att:

- få information om hur dina uppgifter behandlas — den här policyn är en del av den informationen;
- få tillgång till de personuppgifter vi har om dig och få en kopia;
- få felaktiga uppgifter rättade;
- få uppgifter raderade när det inte längre finns en rättslig grund att spara dem;
- begränsa behandlingen medan en fråga om riktighet eller laglighet utreds;
- göra invändning mot behandling som grundas på berättigat intresse;
- få ut uppgifter du lämnat i ett portabelt format när behandlingen grundas på samtycke eller avtal och sker automatiserat;
- återkalla samtycke när som helst, utan att det påverkar behandling som redan skett;
- inte bli föremål för ett beslut som enbart grundas på automatiserad behandling och som har rättsliga eller liknande betydande effekter.

För att utöva en rättighet skriver du till info@stilledev.se. Vi svarar inom en månad och kan förlänga den tiden med upp till två månader vid komplexa begäranden, och berättar i så fall varför. Vi kan behöva verifiera din identitet innan vi agerar. Det är kostnadsfritt att utöva sina rättigheter.

Vissa rättigheter begränsas av rättsliga skyldigheter, till exempel skyldigheten att spara räkenskapsinformation. När det gäller förklarar vi begränsningen i vårt svar.

<!-- id: complaints -->
## 14. Klagomål

Om du anser att vi behandlat dina personuppgifter felaktigt, berätta det för oss först — de flesta frågor kan lösas direkt.

Du har alltid rätt att klaga hos Integritetsskyddsmyndigheten (IMY):

Integritetsskyddsmyndigheten, Box 8114, 104 20 Stockholm.
Telefon: 08-657 61 00. E-post: imy@imy.se. Webbplats: imy.se.

Om du bor i ett annat EES-land kan du också klaga hos din nationella tillsynsmyndighet.

<!-- id: security -->
## 15. Säkerhet

Vi skyddar personuppgifter med åtgärder som står i proportion till risken: krypterade förbindelser (HTTPS) för all trafik, åtkomstkontroll i de system vi använder, minsta möjliga behörighet för tredjepartsintegrationer och ett litet antal personer med åtkomst till uppgifterna.

Funktionen för privata meddelanden tar endast emot förfrågningar från webbplatsen själv, begränsar förfrågningarnas storlek, validerar indata och begränsar antalet anrop per hash av IP-adress. Hemligheter förvaras i driftplattformens miljökonfiguration och checkas inte in i kodförrådet.

Inget system är helt säkert. Om en personuppgiftsincident inträffar som sannolikt innebär en risk för dina rättigheter anmäler vi den till IMY inom 72 timmar när det krävs och informerar dig utan onödigt dröjsmål när lagen kräver det.

<!-- id: children -->
## 16. Barn

Webbplatsen och våra tjänster riktar sig till vuxna och till företrädare för organisationer. Vi samlar inte medvetet in personuppgifter om barn.

I Sverige kan ett barn samtycka till informationssamhällets tjänster från 13 års ålder enligt dataskyddslagen (2018:218). Under den åldern krävs samtycke från en vårdnadshavare. Om vi får kännedom om att vi samlat in uppgifter om ett barn utan nödvändigt samtycke raderar vi dem.

<!-- id: changes -->
## 17. Ändringar av policyn

Vi uppdaterar policyn när vår behandling ändras, när vi byter leverantör eller när lagen kräver det. Aktuell version och datum visas högst upp i dokumentet och i Juridik.

Om en ändring väsentligt påverkar hur vi behandlar dina uppgifter meddelar vi det på webbplatsen innan ändringen träder i kraft. Att du fortsätter använda webbplatsen efter en ändring innebär att du accepterar den uppdaterade policyn för behandling som grundas på berättigat intresse eller rättslig skyldighet; när behandlingen grundas på samtycke frågar vi igen.

<!-- id: contact -->
## 18. Kontakt

Stilledev, Göteborg, Sverige. Webbplats: stilledev.se. E-post: info@stilledev.se.

Skriv med "Integritet" i ämnesraden vid frågor om policyn eller om dina personuppgifter. Vi svarar på svenska eller engelska.
