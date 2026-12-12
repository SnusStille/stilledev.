-- ---------------------------------------------------------------------------
-- Sidvisningar — för statistiken i admin-panelen
--
-- Kör det här i Supabase → SQL Editor. Det är den enda SQL som behövs för
-- statistikfunktionen, och den är skriven för att vara ofarlig att köra två
-- gånger: allt är "if not exists".
--
-- Designen, och varför den ser ut så här:
--
--   * En rad per sidvisning, inte per unik besökare. En besökare som läser
--     tre sidor är tre rader, och "hur många tittade" går alltid att räkna om
--     man vill ha unika — men det motsatta går inte.
--
--   * Ingen IP-adress, ingen user-agent, ingen exakt tidpunkt. Bara vilken
--     dag, vilken väg, och varifrån. Det är vad statistiken behöver, och allt
--     mer vore att spara personuppgifter för att kunna rita ett stapeldiagram.
--     IP:en hashas till en saltad sträng som bara används för att räkna unika
--     besökare inom dygnet; den kan inte vändas tillbaka till en adress.
--
--   * Referrern sparas som en ren kanal (instagram, google, direkt …) och
--     aldrig som en full URL med parametrar. En URL kan innehålla en
--     sökfråga, och en sökfråga är någons ord.
-- ---------------------------------------------------------------------------

create table if not exists public.visits (
    id          bigint generated always as identity primary key,
    -- 'YYYY-MM-DD' i UTC. En dag är en dag, oavsett vilken tidszon panelen
    -- läses i, och en date-kolumn gör group by dygn till en index-scan.
    day         date not null default (now() at time zone 'utc')::date,
    -- "/", "/legal", "/admin" … utan query-sträng. Frågan är aldrig intressant
    -- för statistik och kan innehålla vad som helst.
    path        text not null,
    -- Kanalen besökaren kom från, normaliserad av API:t till ett litet antal
    -- kända värden: instagram, linkedin, google, direkt, intern …
    source      text,
    -- Saltad hash av IP + dag. Inte IP-adressen. Används bara för "unika idag"
    -- och roterar varje dygn eftersom dagen ingår i hashen, så en besökare går
    -- inte att följa över tid.
    visitor     text,
    created_at  timestamptz not null default now()
);

-- Två index: ett för "vad hände i dag" och ett för "vilka dagar finns".
create index if not exists visits_day_idx on public.visits (day desc);
create index if not exists visits_day_source_idx on public.visits (day desc, source);

-- Samma skyddsnivå som de andra tabellerna: RLS på, ingen publik policy.
-- Skrivning sker uteslutande från API:t med service role-nyckeln.
alter table public.visits enable row level security;

-- ---------------------------------------------------------------------------
-- Verifiering: kör det här efteråt
-- ---------------------------------------------------------------------------
--   select relrowsecurity from pg_class where relname = 'visits';   -- true
--   select count(*) from public.visits;                             -- 0 till att börja med
