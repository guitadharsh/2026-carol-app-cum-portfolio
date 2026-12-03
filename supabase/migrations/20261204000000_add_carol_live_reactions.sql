create table if not exists public.carol_reaction_claims (
  session_key text not null references public.carol_sessions(session_key) on delete cascade,
  song_id text not null,
  visitor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (session_key, song_id, visitor_id)
);

alter table public.carol_reaction_claims enable row level security;
revoke all on public.carol_reaction_claims from public, anon, authenticated;
grant all on public.carol_reaction_claims to service_role;

create table if not exists public.carol_reaction_events (
  id uuid primary key default gen_random_uuid(),
  session_key text not null references public.carol_sessions(session_key) on delete cascade,
  song_id text not null,
  reaction text not null check (reaction in ('love', 'smile', 'laugh', 'repeat')),
  created_at timestamptz not null default now()
);

create index if not exists carol_reaction_events_session_created_idx
  on public.carol_reaction_events (session_key, created_at desc);

alter table public.carol_reaction_events enable row level security;
revoke all on public.carol_reaction_events from public, anon, authenticated;
grant select on public.carol_reaction_events to anon, authenticated;
grant all on public.carol_reaction_events to service_role;

drop policy if exists "Carol reaction events are publicly readable"
  on public.carol_reaction_events;
create policy "Carol reaction events are publicly readable"
  on public.carol_reaction_events for select
  to anon, authenticated
  using (true);

create or replace function public.record_carol_reaction(
  p_session_key text,
  p_song_id text,
  p_reaction text,
  p_visitor_id uuid,
  p_is_leader boolean
)
returns table (
  accepted boolean,
  reason text,
  event_id uuid,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_reaction not in ('love', 'smile', 'laugh', 'repeat') then
    raise exception 'Invalid Carol reaction';
  end if;

  if p_reaction = 'repeat' and not p_is_leader then
    raise exception 'Leader authorization is required for repeat prompts';
  end if;

  if not exists (
    select 1
    from public.carol_sessions
    where session_key = p_session_key
      and active_song_id = p_song_id
  ) then
    return query select false, 'song_changed'::text, null::uuid, null::timestamptz;
    return;
  end if;

  if not p_is_leader then
    if p_visitor_id is null then
      raise exception 'Visitor identifier is required';
    end if;

    insert into public.carol_reaction_claims (
      session_key,
      song_id,
      visitor_id
    )
    values (p_session_key, p_song_id, p_visitor_id)
    on conflict do nothing;

    if not found then
      return query select false, 'already_reacted'::text, null::uuid, null::timestamptz;
      return;
    end if;
  end if;

  return query
  insert into public.carol_reaction_events as new_event (
    session_key,
    song_id,
    reaction
  )
  values (p_session_key, p_song_id, p_reaction)
  returning true, null::text, new_event.id, new_event.created_at;
end;
$$;

revoke all on function public.record_carol_reaction(text, text, text, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.record_carol_reaction(text, text, text, uuid, boolean)
  to service_role;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'carol_reaction_events'
  ) then
    execute 'alter publication supabase_realtime add table public.carol_reaction_events';
  end if;
end;
$$;
