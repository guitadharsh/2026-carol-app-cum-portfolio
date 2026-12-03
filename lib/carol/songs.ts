import { songs } from "@/lib/songs";

export function isCarolSongId(value: unknown): value is string {
  return typeof value === "string" && songs.some((song) => song.slug === value);
}
