-- ---------------------------------------------------------------------------
-- Live presence, reply time, and the message inbox
--
-- Kör det här i Supabase → SQL Editor. Filen är ofarlig att köra två gånger:
-- allt är "if not exists", och om messages redan finns från en tidigare
-- version kompletteras den i stället för att skapas om.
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
--              "Stille is online" läser bara panelens egna rader
--              (staff = true, path = '/admin'): panelen är skrivbordet. När
--              Oliver stänger panelen skickar den ett avsked som sätter
--              signed_off_at — då är han offline på en gång, och kolumnen
--              berättar också när han senast var aktiv. Gäst-rader städas
--              bort; staff-rader behålls en månad, eftersom den avskedade
--              raden är det enda minnet av "senast aktiv".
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

-- Samma sak här: en äldre presence kan sakna en kolumn. Lägg till den innan
-- indexen läser den.
alter table public.presence add column if not exists visitor text;
alter table public.presence add column if not exists last_seen timestamptz not null default now();
alter table public.presence add column if not exists path text;
alter table public.presence add column if not exists source text;
alter table public.presence add column if not exists staff boolean not null default false;
-- Ägarens kvitto på att panelen stängdes: då är han offline på en gång, och
-- "senast aktiv" är detta ögonblick. En ny hjärtslag nollställer den — att
-- komma tillbaka är närvaro, inte historik. Kolumnen kom efter tabellen, och
-- API:t faller tillbaka till fem-minuters-regeln tills den här raden har
-- körts en gång.
alter table public.presence add column if not exists signed_off_at timestamptz;
alter table public.presence alter column last_seen set default now();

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

-- Om tabellen redan fanns hoppar create table if not exists över den helt,
-- och då kan answered_at saknas. Det var felet som stoppade första körningen:
-- indexet skapades innan kolumnen fanns. Komplettera först, indexera sedan.
alter table public.messages add column if not exists created_at timestamptz not null default now();
alter table public.messages add column if not exists answered_at timestamptz;
alter table public.messages add column if not exists name text;
alter table public.messages add column if not exists email text;
alter table public.messages add column if not exists request_id text;
alter table public.messages alter column created_at set default now();

-- Äldre varianter av tabellen kallade brödtexten för message eller content.
-- Byt namn när body saknas, så att API:t hittar den under rätt namn.
do $$
begin
    if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'body'
    ) and exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'message'
    ) then
        alter table public.messages rename column message to body;
    end if;

    if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'body'
    ) and exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'content'
    ) then
        alter table public.messages rename column content to body;
    end if;
end $$;

alter table public.messages add column if not exists body text;

-- Om både body och en gammal kolumn finns: behåll båda, fyll body för de
-- gamla raderna, och släpp NOT NULL på den gamla så att nya rader kan skrivas
-- med bara body.
do $$
begin
    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'message'
    ) and exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'body'
    ) then
        execute 'update public.messages set body = message where body is null';
        execute 'alter table public.messages alter column message drop not null';
    end if;

    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'content'
    ) and exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'messages' and column_name = 'body'
    ) then
        execute 'update public.messages set body = content where body is null';
        execute 'alter table public.messages alter column content drop not null';
    end if;
end $$;

create unique index if not exists messages_request_id_key on public.messages (request_id);
create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists messages_answered_idx on public.messages (answered_at desc);

alter table public.messages enable row level security;

-- ---------------------------------------------------------------------------
-- Städning
-- ---------------------------------------------------------------------------
-- API:t städar presence självt då och då. Gäst-rader försvinner minuter efter
-- att fliken stängts; staff-rader behålls en månad eftersom den avskedade är
-- minnet av "senast aktiv". Vill man hellre schemalägga det:
--
--   delete from public.presence
--   where last_seen < now() - interval '15 minutes' and staff = false;
--
--   delete from public.presence
--   where last_seen < now() - interval '30 days' and staff = true;
--
-- Meddelanden sparas tills de raderas i panelen. De innehåller namn och
-- e-postadress och ska behandlas som release_signups, inte som loggar.

-- ---------------------------------------------------------------------------
-- Verifiering
-- ---------------------------------------------------------------------------
--   select relrowsecurity from pg_class where relname = 'presence';  -- true
--   select relrowsecurity from pg_class where relname = 'messages';  -- true
--   select count(*) from public.presence;                            -- 0
--   select column_name from information_schema.columns
--     where table_name = 'presence' and column_name = 'signed_off_at';  -- 1 rad
