create or replace function public.force_carol_follow(
  p_session_key text
)
returns setof public.carol_sessions
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.carol_sessions
  set version = version + 1,
      updated_by = 'leader_force_follow',
      updated_at = now()
  where session_key = p_session_key
    and active_song_id is not null;

  if not found then
    raise exception 'No active Carol song'
      using errcode = 'P0002';
  end if;

  return query
  select *
  from public.carol_sessions
  where session_key = p_session_key;
end;
$$;

revoke all on function public.force_carol_follow(text)
  from public, anon, authenticated;
grant execute on function public.force_carol_follow(text)
  to service_role;
