-- ---------------------------------------------------------------------------
-- Live presence, reply time, and the message inbox
--
-- Kör det här i Supabase → SQL Editor. Filen är ofarlig att köra två gånger:
-- allt är "if not exists".
--
-- Två tabeller, två frågor panelen inte kunde svara på förut:
--
--   presence   vilka som är på sajten just nu. En rad per flik, inte per
--              person. Fliken gör ett id i sessionStorage och skickar en
--              hjärtslag var tjugonde sekund; servern sparar aldrig IP,
--              user-agent eller något som överlever att fliken stängs. En rad
--              som inte hörts av på fem minuter räknas som borta och städas
--              bort efter femton.
--
--   messages   privata meddelanden från kontaktformuläret, så att panelen kan
--              mäta hur lång tid ett svar faktiskt tar. `answered_at` sätts
--              när Oliver markerar meddelandet som besvarat i panelen — inte
--              automatiskt, för panelen kan inte se hans inkorg.
--
-- Båda är service-role-only, precis som visits och release_signups: RLS på,
-- inga policies. API:t läser och skriver med service role-nyckeln.
-- ---------------------------------------------------------------------------

create table if not exists public.presence (
    -- Slumpat id från fliken. Inte ett fingerprint och inte en cookie; det
    -- försvinner när fliken stängs.
    visitor    text primary key,
    last_seen  timestamptz not null default now(),
    -- Sidan fliken står på, utan query-sträng.
    path       text,
    -- Kanalen som tog fliken hit, samma normalisering som visits.source.
    source     text,
    -- true för ägaren, en devmode-session och adminpanelen. Publika räknaren
    -- hoppar över dem: den som tittar på sin egen sajt är inte en besökare.
    staff      boolean not null default false
);

create index if not exists presence_last_seen_idx on public.presence (last_seen desc);
create index if not exists presence_staff_seen_idx on public.presence (staff, last_seen desc);

alter table public.presence enable row level security;

create table if not exists public.messages (
    id           uuid primary key default gen_random_uuid(),
    created_at   timestamptz not null default now(),
    -- Sätts av panelen när Oliver har svarat. NULL betyder "väntar".
    answered_at  timestamptz,
    name         text not null,
    email        text not null,
    body         text not null,
    -- Formulärets requestId. Gör en retry till samma rad i stället för två.
    request_id   text unique
);

create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists messages_answered_idx on public.messages (answered_at desc);

alter table public.messages enable row level security;

-- ---------------------------------------------------------------------------
-- Städning
-- ---------------------------------------------------------------------------
-- API:t städar presence självt då och då. Vill man hellre schemalägga det:
--
--   delete from public.presence
--   where last_seen < now() - interval '15 minutes';
--
-- Meddelanden sparas tills de raderas i panelen. De innehåller namn och
-- e-postadress och ska behandlas som release_signups, inte som loggar.

-- ---------------------------------------------------------------------------
-- Verifiering
-- ---------------------------------------------------------------------------
--   select relrowsecurity from pg_class where relname = 'presence';  -- true
--   select relrowsecurity from pg_class where relname = 'messages';  -- true
--   select count(*) from public.presence;                            -- 0
