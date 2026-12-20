-- After studio-briefs.sql. Stilledev's owner is authenticated by the server.
-- No website client or Supabase user may query the contact inbox directly.
create table public.stille_customers (
 id uuid primary key default gen_random_uuid(),
 name text not null, email text not null unique,
 created_at timestamptz not null default now()
);
create table public.stille_leads (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 source text not null check(source in ('contact','studio')),
 thread_id uuid unique references public.stille_requests(thread_id) on delete cascade,
 name text not null, email text not null, body text not null,
 service text not null, timing text,
 stage text not null default 'new' check(stage in ('new','review','replied','quoted','won','closed')),
 customer_id uuid references public.stille_customers(id),
 created_at timestamptz not null default now(),
 answered_at timestamptz, notified_at timestamptz,
 check ((stage='won')=(customer_id is not null)),
 check ((source='studio')=(thread_id is not null))
);
create index stille_leads_created on public.stille_leads(created_at desc);
create index stille_leads_email on public.stille_leads(email,created_at desc);
create index stille_leads_customer on public.stille_leads(customer_id);
create table public.stille_outbox (
 id uuid primary key, lead_id uuid not null references public.stille_leads(id) on delete cascade,
 kind text not null check(kind in ('reply','quote')),
 amount_sek integer check(amount_sek between 1 and 99999999),
 body text not null check(char_length(body) between 1 and 5000),
 created_at timestamptz not null default now(), sent_at timestamptz,
 check ((kind='quote')=(amount_sek is not null))
);
create index stille_outbox_lead on public.stille_outbox(lead_id,created_at);
create table public.stille_projects (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.stille_customers(id),
 lead_id uuid unique references public.stille_leads(id) on delete set null,
 title text not null, phase text not null default 'discovery' check(phase in ('discovery','development','review','delivered')),
 next_step text not null default '' check(char_length(next_step)<=500),
 created_at timestamptz not null default now()
);
create index stille_projects_customer on public.stille_projects(customer_id);
do $$
declare t text;
begin
 foreach t in array array['stille_leads','stille_customers','stille_outbox','stille_projects'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert,update on public.%I to service_role',t);
  execute format('create policy server_only on public.%I for all to service_role using (true) with check (true)',t);
 end loop;
end $$;
grant delete on public.stille_leads to service_role;

-- A submitted service brief creates a lead in the same transaction. No chat transcript.
create function public.stille_brief_lead() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.stille_leads(request_id,source,thread_id,name,email,body,service,created_at,notified_at)
  select new.thread_id,'studio',new.thread_id,new.customer_name,lower(trim(new.customer_email)),
   left(coalesce(nullif(t.specification->>'summary',''),'See the submitted project brief.'),2000),
   left(coalesce(t.estimate->>'service','Project brief'),100),new.submitted_at,new.notified_at
  from public.stille_threads t where t.id=new.thread_id;
 else
  update public.stille_leads set notified_at=new.notified_at where thread_id=new.thread_id;
 end if;
 return new;
end $$;
create trigger stille_request_lead after insert or update of notified_at on public.stille_requests
for each row execute function public.stille_brief_lead();

create function public.stille_contact(p_request uuid,p_name text,p_email text,p_body text,p_service text,p_timing text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare l public.stille_leads;
begin
 p_email:=lower(trim(p_email));
 perform pg_advisory_xact_lock(hashtext(p_email));
 select * into l from public.stille_leads where request_id=p_request;
 if found then
  if (l.source,l.email,l.name,l.body,l.service,l.timing) is distinct from ('contact'::text,p_email,p_name,p_body,p_service,p_timing)
   then return jsonb_build_object('error','conflict'); end if;
 else
  if (select count(*) from public.stille_leads where email=p_email and created_at>now()-interval '10 minutes')>=3
   then return jsonb_build_object('error','limit'); end if;
  insert into public.stille_leads(request_id,source,name,email,body,service,timing)
  values(p_request,'contact',p_name,p_email,p_body,p_service,p_timing) returning * into l;
 end if;
 return jsonb_build_object('id',l.id,'notified',l.notified_at is not null);
end $$;

create function public.stille_mail_accepted(p_id uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare m public.stille_outbox;
begin
 update public.stille_outbox set sent_at=now() where id=p_id and sent_at is null returning * into m;
 if found then
  update public.stille_leads set answered_at=coalesce(answered_at,now()),
    stage=case when stage in ('won','closed') then stage when m.kind='quote' or stage='quoted' then 'quoted' else 'replied' end
    where id=m.lead_id;
 end if;
end $$;

create function public.stille_convert(p_lead uuid,p_title text) returns uuid
language plpgsql security invoker set search_path='' as $$
declare l public.stille_leads; c uuid; p uuid;
begin
 select * into strict l from public.stille_leads where id=p_lead for update;
 if l.stage='won' then return (select id from public.stille_projects where lead_id=l.id); end if;
 if l.stage='closed' or nullif(trim(p_title),'') is null then raise exception 'Invalid conversion'; end if;
 insert into public.stille_customers(name,email) values(l.name,l.email)
 on conflict(email) do update set email=excluded.email returning id into c;
 update public.stille_leads set stage='won',customer_id=c where id=l.id;
 insert into public.stille_projects(customer_id,lead_id,title) values(c,l.id,left(trim(p_title),120)) returning id into p;
 return p;
end $$;
revoke all on function public.stille_contact(uuid,text,text,text,text,text),public.stille_convert(uuid,text),
 public.stille_mail_accepted(uuid),public.stille_brief_lead() from public,anon,authenticated;
grant execute on function public.stille_contact(uuid,text,text,text,text,text),public.stille_convert(uuid,text),
 public.stille_mail_accepted(uuid),public.stille_brief_lead() to service_role;
notify pgrst,'reload schema';
