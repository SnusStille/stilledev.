-- Stilledev / Custom Websites. Execute as postgres in Supabase SQL Editor.
-- No data from existing applications is read or changed. Requires pg_cron.
create extension if not exists pg_cron;
create table if not exists public.stille_threads (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique check (length(token_hash)=64),
  revision integer not null default 0 check (revision between 0 and 30),
  transcript jsonb not null default '[]' check (jsonb_typeof(transcript)='array'),
  specification jsonb not null default '{}' check (jsonb_typeof(specification)='object'),
  estimate jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours'
);
create index if not exists stille_expiry on public.stille_threads(expires_at);

create table if not exists public.stille_requests (
  thread_id uuid primary key references public.stille_threads(id) on delete cascade,
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  customer_email text not null check (char_length(customer_email) between 5 and 254),
  submitted_at timestamptz not null default now(),
  notified_at timestamptz,
  notice_version text not null default '2026-12-14'
);
create index if not exists stille_inbox on public.stille_requests(submitted_at desc);

create table if not exists public.stille_quota (
  bucket text primary key, hits int not null, expires_at timestamptz not null
);
create index if not exists stille_quota_expiry on public.stille_quota(expires_at);
alter table public.stille_quota enable row level security;
alter table public.stille_requests enable row level security;
alter table public.stille_threads enable row level security;
-- Default deny: no policy for anonymous clients or signed-in Supabase users.
revoke all on public.stille_threads,public.stille_requests,public.stille_quota from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.stille_threads,public.stille_quota to service_role;
grant select,insert,update(notified_at) on public.stille_requests to service_role;

create or replace function public.stille_slot(p_bucket text,p_limit int,p_seconds int)
returns boolean language sql security invoker set search_path='' as $$
  insert into public.stille_quota as q (bucket,hits,expires_at)
  values (p_bucket,1,now()+make_interval(secs=>p_seconds))
  on conflict (bucket) do update set
    hits=case when q.expires_at<=now() then 1 else q.hits+1 end,
    expires_at=case when q.expires_at<=now() then excluded.expires_at else q.expires_at end
  returning hits<=p_limit
$$;

-- Freeze the reviewed revision and burn browser access in one transaction.
create or replace function public.stille_submit(p_hash text,p_revision int,p_name text,p_email text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare tid uuid;
begin
  update public.stille_threads set token_hash=null, expires_at=now()+interval '180 days'
   where token_hash=p_hash and revision=p_revision and expires_at>now() and estimate is not null
   returning id into tid;
  if tid is null then return null; end if;
  insert into public.stille_requests(thread_id,customer_name,customer_email) values(tid,p_name,p_email);
  return tid;
end $$;
revoke all on function public.stille_slot(text,int,int),public.stille_submit(text,int,text,text) from public,anon,authenticated;
grant execute on function public.stille_slot(text,int,int),public.stille_submit(text,int,text,text) to service_role;
select cron.schedule('stille-studio-expiry','17 * * * *',
  'delete from public.stille_threads where expires_at <= now();
   delete from public.stille_quota where expires_at <= now();');
notify pgrst,'reload schema';
