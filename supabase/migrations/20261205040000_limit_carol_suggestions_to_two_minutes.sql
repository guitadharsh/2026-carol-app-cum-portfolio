create or replace function public.submit_carol_song_edit_suggestion(
  p_song_slug text,
  p_suggested_title text,
  p_suggested_parts jsonb,
  p_submitter_hash text,
  p_is_new boolean
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  suggestion_id uuid;
begin
  if length(p_submitter_hash) <> 64 then
    raise exception 'Invalid suggestion submitter.';
  end if;

  if (p_is_new and p_song_slug is not null)
    or (not p_is_new and p_song_slug is null) then
    raise exception 'Invalid song suggestion type.';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_submitter_hash));

  if (
    select count(*)
    from public.carol_song_edit_suggestions
    where submitter_hash = p_submitter_hash
      and created_at > now() - interval '2 minutes'
  ) >= 5 then
    raise exception 'Suggestion limit reached.';
  end if;

  insert into public.carol_song_edit_suggestions (
    song_slug,
    suggested_title,
    suggested_parts,
    submitter_hash,
    is_new
  )
  values (
    p_song_slug,
    p_suggested_title,
    p_suggested_parts,
    p_submitter_hash,
    p_is_new
  )
  returning id into suggestion_id;

  return suggestion_id;
end;
$function$;

revoke all on function public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text,
  boolean
) from public, anon, authenticated;
grant execute on function public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text,
  boolean
) to service_role;
