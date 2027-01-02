-- Each commissioned delivery is separate from BudAI subscriptions.
create table public.stille_orders (
  id uuid primary key,
  number bigint generated always as identity (start with 1001) unique,
  project_id uuid references public.stille_projects(id) on delete set null,
  title text not null check (char_length(title) between 2 and 100),
  category text not null check (category in ('website','game','app','support','other')),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  customer_email text not null check (char_length(customer_email) between 5 and 254),
  lines jsonb not null check (jsonb_typeof(lines)='array' and jsonb_array_length(lines) between 1 and 12),
  amount integer not null check (amount between 300 and 99999999),
  days integer not null check(days between 1 and 90),
  note text not null default '' check (char_length(note)<=400),
  phase text not null default 'planned' check (phase in ('planned','working','review','delivered','cancelled')),
  status text not null default 'draft' check (status in ('draft','preparing','stripe_draft','open','paid','void','uncollectible','deleted')),
  revision uuid not null default gen_random_uuid(),
  attempt uuid, started_at timestamptz,
  customer_ref text, invoice_ref text unique, invoice_number text, invoice_url text, invoice_pdf text,
  due_at timestamptz, paid_at timestamptz, remaining integer, tax_mode text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status='draft' or (attempt is not null and started_at is not null)),
  check (status in ('draft','preparing') or invoice_ref is not null)
);
create index stille_orders_recent on public.stille_orders(created_at desc);
create index stille_orders_project on public.stille_orders(project_id);
alter table public.stille_orders enable row level security;
revoke all on public.stille_orders from public, anon, authenticated, service_role;
grant select,insert,update on public.stille_orders to service_role;
revoke all on sequence public.stille_orders_number_seq from public,anon,authenticated;
grant usage on sequence public.stille_orders_number_seq to service_role;
notify pgrst,'reload schema';
