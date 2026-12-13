-- © 2026 Stilledev. All rights reserved.
--
-- The release list, developer access, and the audit trail.
--
-- Run this once in Supabase → SQL Editor → New query → Run. It is written to
-- be idempotent: running it twice changes nothing and destroys nothing.
--
-- Security model, stated plainly because it is the whole point:
--
--   The anon key is public. It ships in the browser bundle. Everything it can
--   reach is protected by Row Level Security below, so the anon key can do
--   exactly one thing: INSERT a row into release_signups. It cannot read them,
--   cannot read anyone's email, cannot read developer access, and cannot write
--   anything else. The admin panel never touches Supabase from the browser —
--   it goes through /api/admin/*, which runs with the service role key on the
--   server and checks a signed session cookie first.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- People who want a reminder before the release
-- ---------------------------------------------------------------------------

create table if not exists public.release_signups (
    id          uuid primary key default gen_random_uuid(),
    email       text not null,
    -- Lower-cased, trimmed copy for the uniqueness index. Stored separately so
    -- the address is shown back to the owner exactly as it was typed.
    email_key   text generated always as (lower(btrim(email))) stored,
    locale      text,
    referrer    text,
    source      text default 'release-notice',
    notified    boolean not null default false,
    notified_at timestamptz,
    created_at  timestamptz not null default now(),
    constraint release_signups_email_shape check (
        length(email) between 5 and 254 and email like '%_@_%._%'
    )
);

create unique index if not exists release_signups_email_key_idx
    on public.release_signups (email_key);

create index if not exists release_signups_created_idx
    on public.release_signups (created_at desc);

alter table public.release_signups enable row level security;

-- Anyone may add themselves. Nobody may read the list through the anon key.
drop policy if exists "anyone may sign up" on public.release_signups;
create policy "anyone may sign up"
    on public.release_signups
    for insert
    to anon, authenticated
    with check (true);

-- No select, update or delete policy exists for anon/authenticated on purpose.
-- With RLS enabled and no policy, those operations are refused.

-- ---------------------------------------------------------------------------
-- Developer access, granted from the admin panel
-- ---------------------------------------------------------------------------

create table if not exists public.dev_access (
    id           uuid primary key default gen_random_uuid(),
    email        text not null,
    email_key    text generated always as (lower(btrim(email))) stored,
    label        text,
    -- The signed token handed to the person. Long, random, unguessable.
    token        text not null unique,
    active       boolean not null default true,
    expires_at   timestamptz,
    last_used_at timestamptz,
    use_count    integer not null default 0,
    created_at   timestamptz not null default now(),
    revoked_at   timestamptz
);

create unique index if not exists dev_access_email_key_idx
    on public.dev_access (email_key);
create index if not exists dev_access_token_idx
    on public.dev_access (token);

alter table public.dev_access enable row level security;
-- Deliberately no policies at all. Only the service role key, which bypasses
-- RLS by design and never leaves the server, can read or write this table.

-- ---------------------------------------------------------------------------
-- Append-only record of what was done from the admin panel
-- ---------------------------------------------------------------------------

create table if not exists public.admin_events (
    id         uuid primary key default gen_random_uuid(),
    action     text not null,
    detail     jsonb,
    created_at timestamptz not null default now()
);

create index if not exists admin_events_created_idx
    on public.admin_events (created_at desc);

alter table public.admin_events enable row level security;
-- Again: no policies. Service role only.

-- ---------------------------------------------------------------------------
-- The panel's word about the release (mode and date overrides)
-- ---------------------------------------------------------------------------
--
-- One row per overridden value: key = "mode" | "release_at". The gate on the
-- edge, /api/config and the visitor's clock all read these rows before the
-- deploy's environment, so what the panel saves is what every visitor gets.
-- A value equal to the environment deletes its row instead of storing it —
-- see api/admin/data.mjs, the set-release action.

create table if not exists public.site_config (
    key        text primary key,
    value      text not null,
    updated_at timestamptz not null default now()
);

alter table public.site_config enable row level security;
-- Deliberately no policies at all: service role only, exactly like
-- dev_access and admin_events. Nothing in the browser ever writes here —
-- the panel goes through /api/admin/*, which checks the owner session.

-- ---------------------------------------------------------------------------
-- Live presence and the message inbox
-- ---------------------------------------------------------------------------
-- The standalone file is supabase/presence.sql; the same two tables are
-- repeated here so a fresh project gets everything from one run. If messages
-- already exists from an earlier version, run presence.sql instead: it adds
-- the columns that version was missing before it creates the indexes.
--
-- presence is one row per open tab, no IP and no cookie, deleted within
-- fifteen minutes. messages keeps private contact messages so the panel can
-- measure reply time; answered_at is set by the owner in the panel.

create table if not exists public.presence (
    visitor    text primary key,
    last_seen  timestamptz not null default now(),
    path       text,
    source     text,
    staff      boolean not null default false
);

create index if not exists presence_last_seen_idx on public.presence (last_seen desc);
create index if not exists presence_staff_seen_idx on public.presence (staff, last_seen desc);
alter table public.presence enable row level security;

create table if not exists public.messages (
    id           uuid primary key default gen_random_uuid(),
    created_at   timestamptz not null default now(),
    answered_at  timestamptz,
    name         text not null,
    email        text not null,
    body         text not null,
    request_id   text unique
);

create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists messages_answered_idx on public.messages (answered_at desc);
alter table public.messages enable row level security;

-- ---------------------------------------------------------------------------
-- Optional: keep the list tidy
-- ---------------------------------------------------------------------------

-- Rows older than two years are of no use to anyone. Run manually, or schedule
-- with pg_cron if it is enabled:
--
--   delete from public.release_signups
--   where created_at < now() - interval '2 years';

-- ---------------------------------------------------------------------------
-- Sanity check: what the anon key can and cannot do
-- ---------------------------------------------------------------------------
--
-- After running this, open Supabase → Table Editor and confirm RLS is "on" for
-- all three tables. Then, from any browser with the anon key:
--
--   insert   → should succeed
--   select   → should return zero rows, not an error
--   update   → should affect zero rows
--   delete   → should affect zero rows
--
-- If select returns anything, RLS is not enabled and the list is exposed.

-- ---------------------------------------------------------------------------
-- Verifiering: kör det här efteråt och läs svaret
-- ---------------------------------------------------------------------------
--
-- Tre rader, en per tabell. `rls` ska vara true på alla tre, och `policies`
-- ska vara 1 för release_signups och 0 för de andra två. Är rls false på
-- någon av dem är tabellen läsbar med den publika nyckeln — kör om filen.
--
--   select
--     c.relname                              as tabell,
--     c.relrowsecurity                       as rls,
--     (select count(*) from pg_policies p
--       where p.schemaname = 'public' and p.tablename = c.relname) as policies
--   from pg_class c
--   join pg_namespace n on n.oid = c.relnamespace
--   where n.nspname = 'public'
--     and c.relname in ('release_signups', 'dev_access', 'admin_events')
--   order by c.relname;
--
-- Kolumnerna panelen läser, för den som vill se dem:
--
--   release_signups  id, email, locale, referrer, source, notified,
--                    notified_at, created_at
--   dev_access       id, email, label, token, active, expires_at,
--                    last_used_at, use_count, created_at, revoked_at
--   admin_events     id, action, detail, created_at
--
-- Allt ovan skapas av filen ovan. Om en tabell redan finns med ett annat
-- utseende ändrar `create table if not exists` ingenting — då får man lägga
-- till de kolumner som saknas själv, eller släppa tabellen om den är tom.
