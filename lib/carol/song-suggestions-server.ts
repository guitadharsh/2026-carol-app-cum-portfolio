import "server-only";

import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";
import { getCarolSongbook, saveCarolSong } from "@/lib/carol/songbook-server";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";

const suggestionTable = "carol_song_edit_suggestions";

export interface CarolSongEditSuggestion {
  id: string;
  song: CarolSong;
  createdAt: string;
}

interface CarolSongEditSuggestionRow {
  id: string;
  song_slug: string;
  suggested_title: string;
  suggested_parts: unknown;
  created_at: string;
}

function toSuggestion(row: CarolSongEditSuggestionRow): CarolSongEditSuggestion {
  const song = {
    slug: row.song_slug,
    title: row.suggested_title,
    parts: row.suggested_parts,
  };
  if (!isCarolSong(song) || !row.id || !row.created_at) {
    throw new Error("The Carol suggestion queue contains an invalid entry.");
  }

  return {
    id: row.id,
    song,
    createdAt: row.created_at,
  };
}

export async function submitCarolSongEditSuggestion(
  song: CarolSong,
  submitterHash: string,
): Promise<string> {
  const songs = await getCarolSongbook();
  if (!songs.some((currentSong) => currentSong.slug === song.slug)) {
    throw new Error("The song for this suggestion could not be found.");
  }

  const { data, error } = await getCarolSupabaseAdmin().rpc(
    "submit_carol_song_edit_suggestion",
    {
      p_song_slug: song.slug,
      p_suggested_title: song.title,
      p_suggested_parts: song.parts,
      p_submitter_hash: submitterHash,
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
    .select("id, song_slug, suggested_title, suggested_parts, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Unable to load song suggestions: ${error.message}`);
  }
  return (data as CarolSongEditSuggestionRow[]).map(toSuggestion);
}

export async function reviewCarolSongEditSuggestion(
  id: string,
  action: "approve" | "reject",
): Promise<void> {
  const admin = getCarolSupabaseAdmin();
  const { data, error } = await admin
    .from(suggestionTable)
    .select("id, song_slug, suggested_title, suggested_parts, created_at")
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
    if (!songs.some((song) => song.slug === suggestion.song.slug)) {
      throw new Error("The song for this suggestion could not be found.");
    }
    await saveCarolSong(suggestion.song);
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
