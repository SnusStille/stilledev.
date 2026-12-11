# Cookiepolicy

Den här policyn beskriver vilka kakor och vilken lagringsteknik i webbläsaren som Stilledevs webbplats använder, varför de finns och hur du styr dem. Den speglar webbplatsen som den är byggd i dag.

<!-- id: what-are-cookies -->
## 1. Vad kakor och webbläsarlagring är

En kaka är en liten textfil som en webbplats ber webbläsaren spara. Lagring i webbläsaren — localStorage och sessionStorage — fungerar på ett liknande sätt men skickas inte till servern med varje förfrågan. Närliggande tekniker är pixlar och skript som läser eller skriver i dessa lager.

En del av detta är strikt nödvändigt för att leverera en tjänst du bett om. Annat används för statistik, inställningar eller marknadsföring. Reglerna skiljer sig: strikt nödvändig lagring får användas utan samtycke, medan annan lagring i regel inte får det.

<!-- id: summary -->
## 2. Vad webbplatsen använder, kort sammanfattat

Webbplatsen använder inga kakor. Den använder ingen analys, annonsering, sociala pluginer eller spårningsskript från tredje part.

Den använder lagring i webbläsaren för ett enda syfte: att komma ihåg om du bett oss minnas din ljudinställning, och vilken inställning det är. Den lagringen beskrivs i avsnitt 4.

Det finns ingen cookiebanner på webbplatsen eftersom det inte finns något icke-nödvändigt att samtycka till. Kontrollen "Öppna cookieinställningar" i avsnitt 7 i det här dokumentet öppnar cookieinställningarna, där du kan se, ändra eller återkalla ditt val.

<!-- id: legal-basis -->
## 3. Rättslig grund

Lagring av information i och åtkomst till information från din terminalutrustning regleras i Sverige av 9 kap. 28 § lagen (2022:482) om elektronisk kommunikation. Post- och telestyrelsen (PTS) utövar tillsyn över dessa regler.

Lagring som är strikt nödvändig för att tillhandahålla en tjänst som du uttryckligen begärt är undantagen från samtyckeskravet. Lagring som används för att komma ihåg användarens egen inställning för hur en tjänst ska bete sig omfattas av undantaget när inställningen sätts av användaren och inte används för något annat.

De personuppgifter som är inblandade — en ljudinställning och tekniska förfrågningsuppgifter i serverloggar — behandlas enligt GDPR på de grunder som anges i integritetspolicyn. Integritetsskyddsmyndigheten (IMY) utövar tillsyn över den behandlingen.

<!-- id: storage -->
## 4. Lagring som webbplatsen skriver

| Lagring | Typ | Namn | Syfte | Skrivs när | Livslängd |
| --- | --- | --- | --- | --- | --- |
| Inställning | localStorage | `stilledev.preferences` | Kommer ihåg att du bad oss minnas din ljudinställning och om ljudet är avstängt | Först när du väljer "Acceptera kakor" i cookieinställningarna | 180 dagar, tas sedan bort automatiskt |
| Sessionstillstånd | sessionStorage | `stilledev.session-muted` | Håller ljudet avstängt medan du bläddrar på webbplatsen i samma flik | När du stänger av ljudet | Tills fliken stängs |
| Sessionstillstånd | sessionStorage | `stilledev.music-position:*` | Låter bakgrundsmusiken återupptas där den slutade inom sessionen | Under uppspelning | Tills fliken stängs |
| Sessionstillstånd | sessionStorage | `stilledev.music-handoff` | För musiktillståndet från en sida till nästa | När du navigerar | Tills fliken stängs |

Om du väljer "Avvisa kakor" tas inställningsposten bort i stället för att ersättas med en vägran, och inget annat skrivs än de sessionsbundna poster som anges ovan, vilka bara finns under flikens livstid och inte innehåller någon identifierare. "Ångra mitt val" i samma panel tar också bort den. Webbplatsen går fortfarande att använda fullt ut i alla dessa lägen.

Inget av dessa värden innehåller ett namn, en e-postadress, en IP-adress eller en annonsidentifierare. De delas inte med tredje part och används inte för att bygga en profil.

<!-- id: no-cookies -->
## 5. Vad som medvetet inte används

För att vara tydlig med vad webbplatsen inte gör i dag:

- ingen analys- eller statistikjänst;
- inga annons- eller remarketingtaggar;
- inga pixlar från sociala medier eller inbäddade spelare;
- ingen A/B-testtjänst;
- ingen sessionsinspelning eller värmekartor;
- inga typsnitt från en extern typsnittstjänst — typsnittet serveras från den här domänen.

Om något av detta läggs till senare uppdateras policyn och, när samtycke krävs, slås ändringen inte på förrän samtycke samlats in.

<!-- id: third-party -->
## 6. Förfrågningar till tredje part

Webbplatsen laddar inga skript från tredje part. När du använder formuläret för privata meddelanden eller BudAI skickar din webbläsare en förfrågan till vår egen funktion, och vår server kommunicerar med våra e-post- och AI-leverantörer. De anropen sker mellan servrar och innebär inga kakor i din webbläsare.

Om du följer en länk till en extern webbplats — en social profil, ett portföljprojekt eller en kunds webbplats — kan den webbplatsen sätta kakor enligt sin egen policy. Vi har ingen kontroll över dem. Läs policyn för den webbplats du besöker.

<!-- id: your-choice -->
## 7. Ditt val och hur du ändrar det

Du styr inställningslagringen och kan ändra dig när som helst utan att lämna webbplatsen. Allt nedan sker i det här dokumentet eller i din egen webbläsare.

- **Knappen "Öppna cookieinställningar"** i slutet av det här avsnittet öppnar panelen. Det är samma panel som en förstagångsbesökare möts av vid ankomst, och den enda platsen där valet kan ändras, så det finns en enda dokumenterad väg dit.
- **"Ångra mitt val"** i panelen raderar den sparade inställningen och återställer webbplatsen till det läge en förstagångsbesökare är i. Inget behålls efteråt, och webbplatsen beter sig precis som innan du valde något.
- **Rensa webbplatsens data** i webbläsarens inställningar tar bort inställningen direkt.
- **Ett privat fönster** rensar lagringen när fönstret stängs.

"Avvisa kakor" tar också bort den sparade inställningen i stället för att registrera en vägran, så inget spår av ditt besök sparas i något av fallen. Att avvisa kakor minskar inte tillgången till något innehåll på webbplatsen. Det innebär bara att webbplatsen inte kommer ihåg din ljudinställning mellan besök.

Att blockera all lagring i webbläsaren kan påverka ljudkontrollerna och ljudspåret, men inte texten, navigeringen, de juridiska dokumenten eller kontaktformuläret.

<!-- id: browser -->
## 8. Hantera kakor i webbläsaren

Alla större webbläsare låter dig se, blockera och radera lagrad data. Inställningarna finns vanligtvis under integritet eller webbplatsdata:

- Chrome: Inställningar → Sekretess och säkerhet → Kakor från tredje part, och Webbplatsinställningar.
- Safari: Inställningar → Sekretess, och Hantera webbplatsdata.
- Firefox: Inställningar → Integritet och säkerhet → Kakor och webbplatsdata.
- Edge: Inställningar → Kakor och webbplatsbehörigheter.

Att blockera lagring för alla webbplatser kan försämra funktioner på andra webbplatser, till exempel inloggningar.

<!-- id: changes -->
## 9. Ändringar av policyn

Tabellen i avsnitt 4 ses över varje gång webbplatsens lagring ändras. En ny eller ändrad post publiceras här innan ändringen driftsätts. Versionen och datumen högst upp i dokumentet visar vilken version som gäller.

<!-- id: contact -->
## 10. Kontakt

Stilledev, Göteborg, Sverige. Webbplats: stilledev.se. E-post: info@stilledev.se.

Frågor om kakor och lagring i webbläsaren: skriv med "Kakor" i ämnesraden. Post- och telestyrelsen (PTS, pts.se) utövar tillsyn över kakreglerna; Integritetsskyddsmyndigheten (IMY, imy.se) utövar tillsyn över behandlingen av personuppgifter.
