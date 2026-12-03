create table if not exists public.carol_sessions (
  id uuid primary key default gen_random_uuid(),
  session_key text not null unique,
  active_song_id text,
  version bigint not null default 0 check (version >= 0),
  updated_by text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.carol_sessions (session_key, active_song_id, version)
values ('christmas-2026', null, 0)
on conflict (session_key) do nothing;

alter table public.carol_sessions enable row level security;

grant select on public.carol_sessions to anon, authenticated;
grant all on public.carol_sessions to service_role;
revoke insert, update, delete, truncate, references, trigger
  on public.carol_sessions from anon, authenticated;

drop policy if exists "Carol sessions are publicly readable"
  on public.carol_sessions;
create policy "Carol sessions are publicly readable"
  on public.carol_sessions for select
  to anon, authenticated
  using (true);

create or replace function public.get_or_create_carol_session(
  p_session_key text
)
returns setof public.carol_sessions
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.carol_sessions (session_key)
  values (p_session_key)
  on conflict (session_key) do nothing;

  return query
  select *
  from public.carol_sessions
  where session_key = p_session_key;
end;
$$;

revoke all on function public.get_or_create_carol_session(text)
  from public, anon, authenticated;
grant execute on function public.get_or_create_carol_session(text)
  to service_role;

create or replace function public.select_carol_song(
  p_session_key text,
  p_song_id text,
  p_updated_by text
)
returns setof public.carol_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.carol_sessions%rowtype;
begin
  update public.carol_sessions
  set active_song_id = p_song_id,
      version = version + 1,
      updated_by = p_updated_by,
      updated_at = now()
  where session_key = p_session_key
    and active_song_id is distinct from p_song_id;

  if not found then
    select * into current_session
    from public.carol_sessions
    where session_key = p_session_key;

    if not found then
      raise exception 'Carol session not found';
    end if;

    return next current_session;
    return;
  end if;

  return query
  select *
  from public.carol_sessions
  where session_key = p_session_key;
end;
$$;

revoke all on function public.select_carol_song(text, text, text)
  from public, anon, authenticated;
grant execute on function public.select_carol_song(text, text, text)
  to service_role;

create table if not exists public.carol_leader_login_attempts (
  ip_hash text primary key,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts > 0)
);

create index if not exists carol_leader_login_attempts_window_idx
  on public.carol_leader_login_attempts (window_started_at);

alter table public.carol_leader_login_attempts enable row level security;
revoke all on public.carol_leader_login_attempts
  from public, anon, authenticated;
grant all on public.carol_leader_login_attempts to service_role;

create or replace function public.consume_carol_leader_login_attempt(
  p_ip_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_attempts integer;
begin
  insert into public.carol_leader_login_attempts as attempts (
    ip_hash,
    window_started_at,
    attempts
  )
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set attempts = case
        when attempts.window_started_at <= now() - make_interval(secs => p_window_seconds)
          then 1
        else attempts.attempts + 1
      end,
      window_started_at = case
        when attempts.window_started_at <= now() - make_interval(secs => p_window_seconds)
          then now()
        else attempts.window_started_at
      end
  returning attempts into current_attempts;

  delete from public.carol_leader_login_attempts
  where window_started_at < now() - interval '1 day';

  return current_attempts <= p_limit;
end;
$$;

revoke all on function public.consume_carol_leader_login_attempt(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_carol_leader_login_attempt(text, integer, integer)
  to service_role;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'carol_sessions'
  ) then
    execute 'alter publication supabase_realtime add table public.carol_sessions';
  end if;
end;
$$;
