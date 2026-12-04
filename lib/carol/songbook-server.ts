import "server-only";

import { songs as defaultSongs } from "@/lib/songs";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

interface CarolSongOverrideRow {
  slug: string;
  title: string;
  parts: unknown;
  is_new: boolean;
}

async function getSongOverrides(): Promise<CarolSongOverrideRow[]> {
  const { data, error } = await getCarolSupabaseAdmin()
    .from("carol_song_overrides")
    .select("slug, title, parts, is_new")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Unable to load saved Carol songs: ${error.message}`);
  }

  const rows = data as unknown as CarolSongOverrideRow[];
  for (const row of rows) {
    if (
      typeof row.is_new !== "boolean" ||
      !isCarolSong({ slug: row.slug, title: row.title, parts: row.parts })
    ) {
      throw new Error("The saved Carol songbook contains an invalid song.");
    }
  }

  return rows;
}

export async function getCarolSongbook(): Promise<CarolSong[]> {
  const overrides = await getSongOverrides();
  const bySlug = new Map(overrides.map((song) => [song.slug, song]));
  const additions: CarolSong[] = [];

  const catalog = defaultSongs.map((song) => {
    const saved = bySlug.get(song.slug);
    if (!saved) return song;
    if (saved.is_new) {
      throw new Error("A new Carol song conflicts with a built-in song.");
    }
    return { slug: song.slug, title: saved.title, parts: saved.parts as CarolSong["parts"] };
  });

  for (const saved of overrides) {
    if (saved.is_new) additions.push({
      slug: saved.slug,
      title: saved.title,
      parts: saved.parts as CarolSong["parts"],
    });
    else if (!defaultSongs.some((song) => song.slug === saved.slug)) {
      throw new Error("A saved Carol song no longer exists in the built-in songbook.");
    }
  }

  return [...catalog, ...additions];
}

export async function saveCarolSong(song: CarolSong): Promise<CarolSong[]> {
  const admin = getCarolSupabaseAdmin();
  const builtInSong = defaultSongs.some((item) => item.slug === song.slug);
  const { data: existing, error: existingError } = await admin
    .from("carol_song_overrides")
    .select("is_new")
    .eq("slug", song.slug)
    .maybeSingle();

  if (existingError) {
    throw new Error(`Unable to check the saved Carol song: ${existingError.message}`);
  }
  if (!builtInSong && existing && existing.is_new !== true) {
    throw new Error("This song ID conflicts with a saved song.");
  }

  const { error } = await admin.from("carol_song_overrides").upsert(
    {
      ...song,
      is_new: !builtInSong,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" },
  );

  if (error) {
    throw new Error(`Unable to save the Carol song: ${error.message}`);
  }

  return getCarolSongbook();
}
