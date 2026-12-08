create table public.links (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Za-z0-9_-]{3,32}$'),
  target_url text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint links_code_key unique (code)
);

create table public.clicks (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.links(id) on delete cascade,
  referrer text,
  user_agent text,
  device text not null default 'unknown',
  country text,
  created_at timestamptz not null default now()
);

create index clicks_link_id_created_at_idx on public.clicks (link_id, created_at desc);
create index links_expires_at_idx on public.links (expires_at) where expires_at is not null;

alter table public.links enable row level security;
alter table public.clicks enable row level security;
