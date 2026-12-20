-- Only synthetic rows. End the whole transaction even after a successful check.
begin;
set local role service_role;
do $$
declare r uuid:=gen_random_uuid(); l uuid; t uuid; m uuid:=gen_random_uuid(); p uuid; result jsonb;
begin
 result:=public.stille_contact(r,'Fixture','qa-'||r||'@example.invalid','Example','Web','Flexible');
 l:=(result->>'id')::uuid;
 assert l is not null;
 assert (public.stille_contact(r,'Fixture','qa-'||r||'@example.invalid','Example','Web','Flexible')->>'id')::uuid=l;
 assert (public.stille_contact(r,'Fixture','qa-'||r||'@example.invalid','Changed','Web','Flexible')->>'error')='conflict';
 insert into public.stille_outbox(id,lead_id,kind,amount_sek,body) values(m,l,'quote',1234,'Fixture');
 perform public.stille_mail_accepted(m);
 assert exists(select from public.stille_leads where id=l and stage='quoted' and answered_at is not null);
 p:=public.stille_convert(l,'Fixture');
 assert public.stille_convert(l,'Fixture')=p;
 update public.stille_projects set phase='development' where id=p;
 assert exists(select from public.stille_projects x join public.stille_customers c on c.id=x.customer_id where x.id=p and x.phase='development');
 insert into public.stille_threads(estimate) values('{"service":"Website"}') returning id into t;
 insert into public.stille_requests(thread_id,customer_name,customer_email) values(t,'Fixture','qa@example.invalid');
 update public.stille_requests set notified_at=now() where thread_id=t;
 assert exists(select from public.stille_leads where thread_id=t and notified_at is not null);
 delete from public.stille_threads where id=t;
 assert not exists(select from public.stille_leads where thread_id=t);
end $$;
reset role;
select count(*) as tables, bool_and(relrowsecurity and not has_table_privilege('anon',oid,'select,insert,update,delete')
 and not has_table_privilege('authenticated',oid,'select,insert,update,delete')) as isolated
from pg_class where relnamespace='public'::regnamespace and relname in ('stille_leads','stille_customers','stille_projects','stille_outbox');
rollback;
