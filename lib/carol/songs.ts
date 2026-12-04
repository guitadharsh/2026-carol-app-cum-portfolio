import { songs } from "@/lib/songs";
import type { CarolSong } from "@/lib/carol/songbook-types";

export function isCarolSongId(
  value: unknown,
  songList: readonly CarolSong[] = songs,
): value is string {
  return typeof value === "string" && songList.some((song) => song.slug === value);
}
