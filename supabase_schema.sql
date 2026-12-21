-- Run this once in Supabase -> SQL Editor -> New Query

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  place_id text,
  name text not null,
  segment text not null,
  state text not null default 'Malaysia',
  address text not null default '',
  phone text not null default '',
  normalized_phone text not null default '',
  whatsapp_url text,
  website text,
  email text,
  facebook text,
  instagram text,
  rating numeric,
  reviews integer default 0,
  stage text not null default 'New',
  score integer not null default 1,
  reason_line text default '',
  uniform_guess text default '',
  signals jsonb not null default '{}'::jsonb,
  order_value numeric not null default 0,
  follow_up_date date,
  notes text default '',
  source text not null default 'Google Places API',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_phone on leads (normalized_phone);
create index if not exists idx_leads_stage on leads (stage);

create table if not exists outreach_log (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete set null,
  lead_name text,
  sent_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_outreach_date on outreach_log (sent_date);

create table if not exists dnc_list (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  normalized_phone text not null default '',
  reason text default 'Opted out',
  created_at timestamptz not null default now()
);

create table if not exists search_cache (
  cache_key text primary key,
  query_text text not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists message_templates (
  id text primary key,
  lang text not null,
  step text not null,
  body text not null,
  updated_at timestamptz not null default now()
);
