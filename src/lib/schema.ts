export const SCHEMA = `
create table if not exists users(
  id uuid primary key default gen_random_uuid(), name text not null, email text not null unique,
  password_hash text not null, role text not null default 'miembro', active boolean not null default true,
  created_at timestamptz not null default now());
create table if not exists companies(
  id uuid primary key default gen_random_uuid(), name text not null, nit text not null default '',
  data jsonb not null default '{}', logo_file uuid,
  keywords text[] not null default '{}', unspsc text[] not null default '{}', departments text[] not null default '{}',
  min_value double precision, max_value double precision, created_at timestamptz not null default now());
create table if not exists company_members(
  company_id uuid references companies(id) on delete cascade, user_id uuid references users(id) on delete cascade,
  primary key(company_id,user_id));
create table if not exists sessions(
  token_hash text primary key, user_id uuid not null references users(id) on delete cascade,
  company_id uuid references companies(id) on delete set null, expires_at timestamptz not null);
create table if not exists login_attempts(key text not null, at timestamptz not null default now());
create index if not exists login_attempts_key on login_attempts(key,at);
create table if not exists password_resets(token_hash text primary key, user_id uuid not null references users(id) on delete cascade, expires_at timestamptz not null);
create table if not exists experiences(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  client text not null, contract_no text not null default '', object text not null, value double precision not null default 0,
  start_date text, end_date text, unspsc text[] not null default '{}', created_at timestamptz not null default now());
create table if not exists searches(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  name text not null, filters jsonb not null, frequency text not null default 'siempre', recipients text[] not null default '{}',
  last_run_at timestamptz, last_mail_at timestamptz, last_error text, created_at timestamptz not null default now());
create table if not exists hits(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  search_id uuid references searches(id) on delete set null, process_id text not null, data jsonb not null, score int,
  state text not null default 'nueva', found_at timestamptz not null default now(), emailed_at timestamptz,
  unique(company_id,process_id));
create table if not exists bids(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  process_id text not null, data jsonb not null, stage text not null default 'analisis', deadline timestamptz,
  offer_value double precision, lines jsonb not null default '[]', reqs jsonb not null default '{}', notes text not null default '',
  responsible uuid references users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(company_id,process_id));
create table if not exists files(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  name text not null, mime text not null, size int not null, complete boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists file_chunks(
  file_id uuid references files(id) on delete cascade, idx int not null, data bytea not null, primary key(file_id,idx));
create table if not exists documents(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  bid_id uuid references bids(id) on delete set null, file_id uuid not null references files(id) on delete cascade,
  name text not null, category text not null default 'otros', issued_at text, expires_at text,
  archived boolean not null default false, created_at timestamptz not null default now());
create table if not exists templates(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  name text not null, description text not null default '', body text not null, created_at timestamptz not null default now());
create table if not exists generated(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  bid_id uuid references bids(id) on delete set null, template_key text not null default '', title text not null, body text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists bid_items(
  id uuid primary key default gen_random_uuid(), bid_id uuid not null references bids(id) on delete cascade,
  title text not null, hint text not null default '', category text, template_key text, done boolean not null default false,
  document_id uuid references documents(id) on delete set null, generated_id uuid references generated(id) on delete set null,
  due text, position int not null default 0);
create table if not exists bid_events(
  id uuid primary key default gen_random_uuid(), bid_id uuid not null references bids(id) on delete cascade,
  author text not null, text text not null, at timestamptz not null default now());
create table if not exists settings(key text primary key, value jsonb not null);
create table if not exists sent_reminders(key text primary key, at timestamptz not null default now());
create table if not exists locks(name text primary key, at timestamptz not null);
alter table companies add column if not exists plan text;
alter table companies add column if not exists paid_until text;
create table if not exists leads(
  id uuid primary key default gen_random_uuid(), name text not null, company text not null, email text not null, phone text not null default '',
  plan text not null default '', message text not null default '', state text not null default 'nuevo', created_at timestamptz not null default now());
create table if not exists payments(
  id uuid primary key default gen_random_uuid(), code text not null unique, lead_id uuid references leads(id) on delete set null, company_id uuid references companies(id) on delete set null,
  plan text not null, amount int not null, name text not null, company text not null, email text not null, phone text not null default '',
  method text not null default '', state text not null default 'abierto', ref text, payer text not null default '', note text not null default '',
  pending_user uuid references users(id) on delete set null, until text, created_at timestamptz not null default now(), paid_at timestamptz);
create index if not exists payments_state on payments(state,created_at desc);
create index if not exists hits_company on hits(company_id,state,found_at desc);
create index if not exists bids_company on bids(company_id,stage);
create index if not exists documents_company on documents(company_id,category);
create index if not exists bid_items_bid on bid_items(bid_id,position);
alter table generated add column if not exists signatures jsonb not null default '{}';
alter table companies add column if not exists demo boolean not null default false;
alter table users add column if not exists demo boolean not null default false;
create table if not exists sources(
  id uuid primary key default gen_random_uuid(), name text not null, url text not null unique, depto text not null default '',
  active boolean not null default true, items int not null default 0, last_ok timestamptz, last_try timestamptz, last_error text,
  created_at timestamptz not null default now());
create table if not exists notices(
  id text primary key, source_id uuid not null references sources(id) on delete cascade, data jsonb not null, texto text not null,
  abierto boolean not null, first_seen timestamptz not null default now(), last_seen timestamptz not null default now());
create table if not exists cache(key text primary key, value jsonb not null, at timestamptz not null default now());
create index if not exists notices_vivos on notices(abierto,first_seen desc);
create table if not exists rivals(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  nit text not null, name text not null, created_at timestamptz not null default now(), unique(company_id,nit));
alter table bid_items add column if not exists extra uuid[] not null default '{}';
update bid_items set category='experiencia' where category is null and template_key='experiencia';
alter table companies add column if not exists ai_key text;
alter table companies add column if not exists ai_tail text;
create table if not exists analyses(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies(id) on delete cascade,
  process_id text not null, process jsonb not null, sources jsonb not null default '[]', state text not null default 'leyendo', step text not null default '',
  result jsonb, chat jsonb not null default '[]', model text not null default '', error text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(company_id,process_id));
create index if not exists companies_demo on companies(created_at) where demo;
`;
