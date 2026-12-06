alter table public.carol_song_overrides
  add column if not exists source_slug text;

alter table public.carol_song_overrides
  drop constraint if exists carol_song_overrides_source_slug_new_check;

alter table public.carol_song_overrides
  add constraint carol_song_overrides_source_slug_new_check
  check (source_slug is null or is_new = false);

drop index if exists public.carol_song_overrides_source_slug_unique;
create unique index carol_song_overrides_source_slug_unique
  on public.carol_song_overrides (source_slug)
  where source_slug is not null;

alter table public.carol_song_edit_suggestions
  add column if not exists suggested_slug text;

update public.carol_song_edit_suggestions
set suggested_slug = 'carol-song-' || replace(id::text, '-', '')
where is_new
  and suggested_slug is null;

alter table public.carol_song_edit_suggestions
  drop constraint if exists carol_song_edit_suggestions_suggested_slug_check;

alter table public.carol_song_edit_suggestions
  add constraint carol_song_edit_suggestions_suggested_slug_check
  check (
    (is_new and suggested_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
    or (
      not is_new
      and (
        suggested_slug is null
        or suggested_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      )
    )
  );

drop index if exists public.carol_song_edit_suggestions_pending_slug_unique;
create unique index carol_song_edit_suggestions_pending_slug_unique
  on public.carol_song_edit_suggestions (suggested_slug)
  where suggested_slug is not null and status = 'pending';

drop function if exists public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text,
  boolean
);

create or replace function public.submit_carol_song_edit_suggestion(
  p_song_slug text,
  p_suggested_title text,
  p_suggested_parts jsonb,
  p_submitter_hash text,
  p_is_new boolean,
  p_suggested_slug text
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

  if (p_is_new and (p_song_slug is not null or p_suggested_slug is null))
    or (not p_is_new and p_song_slug is null) then
    raise exception 'Invalid song suggestion type.';
  end if;

  if p_suggested_slug is not null and (
    length(p_suggested_slug) > 100
    or p_suggested_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ) then
    raise exception 'Invalid song ID.';
  end if;

  if p_suggested_slug is not null and exists (
    select 1
    from public.carol_song_overrides
    where slug = p_suggested_slug
      and slug <> coalesce(p_song_slug, '')
  ) then
    raise exception 'Song ID is already in use.';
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
    suggested_slug,
    suggested_title,
    suggested_parts,
    submitter_hash,
    is_new
  )
  values (
    p_song_slug,
    p_suggested_slug,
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
  boolean,
  text
) from public, anon, authenticated;
grant execute on function public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text,
  boolean,
  text
) to service_role;

create or replace function public.update_carol_song_suggestion_slug()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
begin
  if old.slug <> new.slug then
    update public.carol_song_edit_suggestions
    set song_slug = new.slug
    where song_slug = old.slug
      and status = 'pending';
  end if;

  return new;
end;
$function$;

drop trigger if exists carol_song_overrides_update_suggestion_slug
  on public.carol_song_overrides;

create trigger carol_song_overrides_update_suggestion_slug
after update of slug on public.carol_song_overrides
for each row
execute function public.update_carol_song_suggestion_slug();
