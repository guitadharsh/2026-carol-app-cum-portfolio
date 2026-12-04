create table if not exists public.carol_song_edit_suggestions (
  id uuid primary key default gen_random_uuid(),
  song_slug text not null,
  suggested_title text not null,
  suggested_parts jsonb not null check (jsonb_typeof(suggested_parts) = 'array'),
  submitter_hash text not null check (length(submitter_hash) = 64),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists carol_song_edit_suggestions_pending_idx
  on public.carol_song_edit_suggestions (created_at)
  where status = 'pending';

alter table public.carol_song_edit_suggestions enable row level security;
revoke all on public.carol_song_edit_suggestions from public, anon, authenticated;
grant all on public.carol_song_edit_suggestions to service_role;

create or replace function public.submit_carol_song_edit_suggestion(
  p_song_slug text,
  p_suggested_title text,
  p_suggested_parts jsonb,
  p_submitter_hash text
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

  perform pg_advisory_xact_lock(hashtext(p_submitter_hash));

  if (
    select count(*)
    from public.carol_song_edit_suggestions
    where submitter_hash = p_submitter_hash
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'Suggestion limit reached.';
  end if;

  insert into public.carol_song_edit_suggestions (
    song_slug,
    suggested_title,
    suggested_parts,
    submitter_hash
  )
  values (
    p_song_slug,
    p_suggested_title,
    p_suggested_parts,
    p_submitter_hash
  )
  returning id into suggestion_id;

  return suggestion_id;
end;
$function$;

revoke all on function public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text
) from public, anon, authenticated;
grant execute on function public.submit_carol_song_edit_suggestion(
  text,
  text,
  jsonb,
  text
) to service_role;

grant select on public.carol_song_overrides to anon, authenticated;

do $policy$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'carol_song_overrides'
      and policyname = 'Public can read Carol songbook change events'
  ) then
    execute 'create policy "Public can read Carol songbook change events"
      on public.carol_song_overrides
      for select
      to anon, authenticated
      using (true)';
  end if;
end;
$policy$;

do $publication$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'carol_song_overrides'
  ) then
    execute 'alter publication supabase_realtime add table public.carol_song_overrides';
  end if;
end;
$publication$;
