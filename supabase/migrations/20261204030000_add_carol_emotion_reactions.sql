alter table public.carol_reaction_events
  drop constraint if exists carol_reaction_events_reaction_check;

alter table public.carol_reaction_events
  add constraint carol_reaction_events_reaction_check
  check (reaction in ('love', 'smile', 'laugh', 'angry', 'cry', 'repeat'));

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
  if p_reaction not in ('love', 'smile', 'laugh', 'angry', 'cry', 'repeat') then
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

    insert into public.carol_reaction_claims as claims (
      session_key,
      song_id,
      visitor_id
    )
    values (p_session_key, p_song_id, p_visitor_id)
    on conflict (session_key, song_id, visitor_id) do update
    set reaction_count = claims.reaction_count + 1
    where claims.reaction_count < 5;

    if not found then
      return query select false, 'reaction_limit'::text, null::uuid, null::timestamptz;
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
