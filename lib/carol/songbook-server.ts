import "server-only";

import { songs as defaultSongs } from "@/lib/songs";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

interface CarolSongOverrideRow {
  slug: string;
  title: string;
  parts: unknown;
  is_new: boolean;
  source_slug: string | null;
}

async function getSongOverrides(): Promise<CarolSongOverrideRow[]> {
  const { data, error } = await getCarolSupabaseAdmin()
    .from("carol_song_overrides")
    .select("slug, title, parts, is_new, source_slug")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Unable to load saved Carol songs: ${error.message}`);
  }

  const rows = data as unknown as CarolSongOverrideRow[];
  for (const row of rows) {
    if (
      typeof row.is_new !== "boolean" ||
      (row.source_slug !== null && typeof row.source_slug !== "string") ||
      (row.is_new && row.source_slug !== null) ||
      !isCarolSong({ slug: row.slug, title: row.title, parts: row.parts })
    ) {
      throw new Error("The saved Carol songbook contains an invalid song.");
    }
  }

  return rows;
}

export async function getCarolSongbook(): Promise<CarolSong[]> {
  const overrides = await getSongOverrides();
  const builtInOverrides = new Map<string, CarolSongOverrideRow>();
  const additions: CarolSong[] = [];

  for (const saved of overrides) {
    if (saved.is_new) {
      additions.push({
        slug: saved.slug,
        title: saved.title,
        parts: saved.parts as CarolSong["parts"],
      });
      continue;
    }

    const sourceSlug = saved.source_slug ?? saved.slug;
    if (!defaultSongs.some((song) => song.slug === sourceSlug)) {
      throw new Error("A saved Carol song no longer exists in the built-in songbook.");
    }
    if (builtInOverrides.has(sourceSlug)) {
      throw new Error("Multiple saved songs refer to the same built-in song.");
    }
    builtInOverrides.set(sourceSlug, saved);
  }

  const catalog = defaultSongs.map((song) => {
    const saved = builtInOverrides.get(song.slug);
    if (!saved) return song;
    return {
      slug: saved.slug,
      title: saved.title,
      parts: saved.parts as CarolSong["parts"],
    };
  });
  const songs = [...catalog, ...additions];

  if (new Set(songs.map((song) => song.slug)).size !== songs.length) {
    throw new Error("The saved Carol songbook contains duplicate song IDs.");
  }

  return songs;
}

export async function saveCarolSong(
  song: CarolSong,
  originalSlug?: string,
): Promise<CarolSong[]> {
  const admin = getCarolSupabaseAdmin();
  const previousSlug = originalSlug ?? song.slug;
  const { data: existing, error: existingError } = await admin
    .from("carol_song_overrides")
    .select("slug, is_new, source_slug")
    .eq("slug", previousSlug)
    .maybeSingle();

  if (existingError) {
    throw new Error(`Unable to check the saved Carol song: ${existingError.message}`);
  }
  if (originalSlug === undefined && existing) {
    throw new Error("This song ID is already in use.");
  }

  const sourceSlug =
    originalSlug === undefined
      ? null
      : existing
        ? existing.is_new
          ? null
          : existing.source_slug ?? existing.slug
        : defaultSongs.some((item) => item.slug === previousSlug)
          ? previousSlug
          : null;

  if (originalSlug !== undefined && !existing && sourceSlug === null) {
    throw new Error("This song has changed. Refresh the songbook and try again.");
  }

  const isNew = sourceSlug === null;
  if (
    (isNew && defaultSongs.some((item) => item.slug === song.slug)) ||
    (sourceSlug !== null &&
      defaultSongs.some((item) => item.slug === song.slug) &&
      song.slug !== sourceSlug)
  ) {
    throw new Error("This song ID is already used by a built-in song.");
  }

  if (song.slug !== previousSlug) {
    const { data: conflictingSong, error: conflictError } = await admin
      .from("carol_song_overrides")
      .select("slug")
      .eq("slug", song.slug)
      .maybeSingle();

    if (conflictError) {
      throw new Error(`Unable to check the song ID: ${conflictError.message}`);
    }
    if (conflictingSong) {
      throw new Error("This song ID is already in use.");
    }
  }

  const record = {
    ...song,
    is_new: isNew,
    source_slug:
      isNew || song.slug === sourceSlug ? null : sourceSlug,
    updated_at: new Date().toISOString(),
  };
  const result = existing
    ? await admin
        .from("carol_song_overrides")
        .update(record)
        .eq("slug", previousSlug)
    : await admin.from("carol_song_overrides").insert(record);

  if (result.error) {
    throw new Error(`Unable to save the Carol song: ${result.error.message}`);
  }

  return getCarolSongbook();
}
