-- Production BudAI workspace. No grants to the browser or customer JWTs.
create table public.stille_ecosystem (
  area text not null, k text not null, data jsonb not null,
  rev uuid not null default gen_random_uuid(), touched timestamptz not null default now(),
  primary key(area,k), constraint bounded_key check(length(k) <= 350)
);
alter table public.stille_ecosystem enable row level security;
revoke all on public.stille_ecosystem from public, anon, authenticated;
grant select,insert,update,delete on public.stille_ecosystem to service_role;
create index stille_eco_recent on public.stille_ecosystem (area,touched desc);
create index stille_eco_expiry on public.stille_ecosystem (touched);

-- Resolve identity from an opaque server-hashed cookie, never a request user id.
create function public.stille_eco_load(sid text, action text, mail text, item text, report text, admin_view boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare actor text; login_id text; result jsonb;
begin
  if random() < 0.025 then
    delete from public.stille_ecosystem where
      (area in ('sessions','reports') and (data->>'expires')::bigint < extract(epoch from now())*1000)
      or (area like 'chats:g-%' and touched < now()-interval '1 day')
      or (area in ('events','inquiries','waitlist','usage') and touched < now()-interval '90 days');
  end if;
  select data->>'id' into actor from public.stille_ecosystem
    where area='sessions' and k=sid and (data->>'expires')::bigint>extract(epoch from now())*1000;
  if action in ('login','register') then
    select data#>>'{}' into login_id from public.stille_ecosystem where area='emails' and k=mail;
  end if;
  select coalesce(jsonb_agg(jsonb_build_array(area,k,
      case when area like 'chats:%' and action='state' then data-'messages'-'versions'-'report'
           else data end,rev) order by touched desc),'[]'::jsonb) into result
    from public.stille_ecosystem where
    (area='settings' and k='config') or (area='sessions' and k=sid)
    or (area='emails' and k=mail and action in ('register','login'))
    or (area='users' and k=login_id)
    or (actor is not null and (
      (area in ('users','billing','customers') and k=actor)
      or (area in ('credits','usage') and split_part(k,'/',1)=actor)
      or (area='invoices:'||actor)
      or (area='chats:'||actor and (k=item or action in ('state','search','register','delete-account')))
      or (area='reports' and k=report and data->>'uid'=actor)
      or (area='inquiries' and k=item and exists (select 1 from public.stille_ecosystem t where t.area='chats:'||actor and t.k=item))
      or (area='waitlist' and action='waitlist' and k=item)
    ))
    or (admin_view and area in ('users','billing','credits','usage','sales','inquiries','partner','events','waitlist','receipts'));
  return result;
end $$;

-- Atomic optimistic writes. A competing revision invalidates the entire operation.
create function public.stille_eco_commit(changes jsonb, sid text, session_rev uuid, actor_rev uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare x jsonb; a text; key_id text; old_rev uuid; actor text;
begin
  if session_rev is not null then
    select data->>'id' into actor from public.stille_ecosystem where area='sessions' and k=sid and rev=session_rev for update;
    if not found then return false; end if;
    if actor_rev is not null then
      perform 1 from public.stille_ecosystem where area='users' and k=actor and rev=actor_rev for update;
      if not found then return false; end if;
    end if;
  end if;
  for x in select value from jsonb_array_elements(changes) order by value->>0,value->>1 loop
    a:=x->>0; key_id:=x->>1; old_rev:=(x->>3)::uuid;
    if x->2='null'::jsonb then
      delete from public.stille_ecosystem where area=a and k=key_id and (old_rev is null or rev=old_rev);
      if not found and old_rev is not null then raise exception 'revision'; end if;
    elsif old_rev is null then
      insert into public.stille_ecosystem(area,k,data) values(a,key_id,x->2);
    else
      update public.stille_ecosystem set data=x->2,rev=gen_random_uuid(),touched=now() where area=a and k=key_id and rev=old_rev;
      if not found then raise exception 'revision'; end if;
    end if;
  end loop;
  return true;
exception when unique_violation or raise_exception then return false;
end $$;
revoke all on function public.stille_eco_load(text,text,text,text,text,boolean),public.stille_eco_commit(jsonb,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.stille_eco_load(text,text,text,text,text,boolean),public.stille_eco_commit(jsonb,text,uuid,uuid) to service_role;
