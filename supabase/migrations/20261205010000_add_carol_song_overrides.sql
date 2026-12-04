create table if not exists public.carol_song_overrides (
  slug text primary key,
  title text not null,
  parts jsonb not null check (jsonb_typeof(parts) = 'array'),
  is_new boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.carol_song_overrides enable row level security;
revoke all on public.carol_song_overrides from public, anon, authenticated;
grant all on public.carol_song_overrides to service_role;
