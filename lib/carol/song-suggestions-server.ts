import "server-only";

import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";
import { getCarolSongbook, saveCarolSong } from "@/lib/carol/songbook-server";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";

const suggestionTable = "carol_song_edit_suggestions";

export interface CarolSongEditSuggestion {
  id: string;
  song: CarolSong;
  songSlug: string | null;
  createdAt: string;
  isNew: boolean;
}

interface CarolSongEditSuggestionRow {
  id: string;
  song_slug: string | null;
  suggested_slug: string | null;
  suggested_title: string;
  suggested_parts: unknown;
  created_at: string;
  is_new: boolean;
}

function toSuggestion(row: CarolSongEditSuggestionRow): CarolSongEditSuggestion {
  const song = {
    slug: row.suggested_slug ?? row.song_slug,
    title: row.suggested_title,
    parts: row.suggested_parts,
  };
  if (
    !isCarolSong(song) ||
    !row.id ||
    !row.created_at ||
    typeof row.is_new !== "boolean" ||
    row.is_new !== (row.song_slug === null) ||
    (row.is_new
      ? typeof row.suggested_slug !== "string"
      : row.suggested_slug !== null &&
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.suggested_slug))
  ) {
    throw new Error("The Carol suggestion queue contains an invalid entry.");
  }

  return {
    id: row.id,
    song,
    songSlug: row.song_slug,
    createdAt: row.created_at,
    isNew: row.is_new,
  };
}

export async function submitCarolSongEditSuggestion(
  song: CarolSong,
  isNew: boolean,
  submitterHash: string,
  originalSlug?: string,
): Promise<string> {
  const songs = await getCarolSongbook();
  if (isNew) {
    if (songs.some((currentSong) => currentSong.slug === song.slug)) {
      throw new Error("This song ID is already in use.");
    }
  } else {
    const currentSlug = originalSlug ?? song.slug;
    if (!songs.some((currentSong) => currentSong.slug === currentSlug)) {
      throw new Error("The song for this suggestion could not be found.");
    }
    if (
      song.slug !== currentSlug &&
      (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(song.slug) ||
        songs.some((currentSong) => currentSong.slug === song.slug))
    ) {
      throw new Error("This song ID is invalid or already in use.");
    }
  }

  const sourceSlug = isNew ? null : originalSlug ?? song.slug;
  const { data, error } = await getCarolSupabaseAdmin().rpc(
    "submit_carol_song_edit_suggestion",
    {
      p_song_slug: sourceSlug,
      p_suggested_title: song.title,
      p_suggested_parts: song.parts,
      p_submitter_hash: submitterHash,
      p_is_new: isNew,
      p_suggested_slug:
        isNew || song.slug !== sourceSlug ? song.slug : null,
    },
  );
  if (error) {
    throw new Error(`Unable to submit the song suggestion: ${error.message}`);
  }
  if (typeof data !== "string") {
    throw new Error("The song suggestion was not saved.");
  }
  return data;
}

export async function listPendingCarolSongEditSuggestions(): Promise<
  CarolSongEditSuggestion[]
> {
  const { data, error } = await getCarolSupabaseAdmin()
    .from(suggestionTable)
    .select("id, song_slug, suggested_slug, suggested_title, suggested_parts, created_at, is_new")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Unable to load song suggestions: ${error.message}`);
  }
  return (data as CarolSongEditSuggestionRow[]).map(toSuggestion);
}

export async function countPendingCarolSongEditSuggestions(): Promise<number> {
  const { count, error } = await getCarolSupabaseAdmin()
    .from(suggestionTable)
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  if (error) {
    throw new Error(`Unable to count song suggestions: ${error.message}`);
  }
  if (count === null) {
    throw new Error("The song suggestion count was unavailable.");
  }
  return count;
}

export async function reviewCarolSongEditSuggestion(
  id: string,
  action: "approve" | "reject",
): Promise<void> {
  const admin = getCarolSupabaseAdmin();
  const { data, error } = await admin
    .from(suggestionTable)
    .select("id, song_slug, suggested_slug, suggested_title, suggested_parts, created_at, is_new")
    .eq("id", id)
    .eq("status", "pending")
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load the song suggestion: ${error.message}`);
  }
  if (!data) {
    throw new Error("This suggestion has already been reviewed.");
  }

  const suggestion = toSuggestion(data as CarolSongEditSuggestionRow);
  if (action === "approve") {
    const songs = await getCarolSongbook();
    if (
      !suggestion.isNew &&
      (!suggestion.songSlug ||
        !songs.some((song) => song.slug === suggestion.songSlug))
    ) {
      throw new Error("The song for this suggestion could not be found.");
    }
    await saveCarolSong(
      suggestion.song,
      suggestion.songSlug ?? undefined,
    );
  }

  const { data: updated, error: updateError } = await admin
    .from(suggestionTable)
    .update({
      status: action === "approve" ? "approved" : "rejected",
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (updateError) {
    throw new Error(`Unable to update the song suggestion: ${updateError.message}`);
  }
  if (!updated) {
    throw new Error("This suggestion has already been reviewed.");
  }
}
