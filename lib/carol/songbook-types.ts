export type CarolSongPart = {
  type: "stanza" | "chorus";
  text: string | string[];
};

export type CarolSong = {
  title: string;
  slug: string;
  parts: CarolSongPart[];
};

function isCarolSongPart(value: unknown): value is CarolSongPart {
  if (!value || typeof value !== "object") return false;

  const part = value as Record<string, unknown>;
  return (
    (part.type === "stanza" || part.type === "chorus") &&
    (typeof part.text === "string" ||
      (Array.isArray(part.text) &&
        part.text.every((line) => typeof line === "string")))
  );
}

export function isCarolSong(value: unknown): value is CarolSong {
  if (!value || typeof value !== "object") return false;

  const song = value as Record<string, unknown>;
  if (
    typeof song.title !== "string" ||
    song.title.trim().length === 0 ||
    song.title.length > 200 ||
    typeof song.slug !== "string" ||
    song.slug.length > 100 ||
    !/^[a-z0-9]+(?:[ -][a-z0-9]+)*$/.test(song.slug) ||
    !Array.isArray(song.parts) ||
    song.parts.length === 0 ||
    song.parts.length > 40
  ) {
    return false;
  }

  let totalTextLength = 0;
  let hasLyrics = false;
  for (const partValue of song.parts) {
    if (!isCarolSongPart(partValue)) return false;

    const lines =
      typeof partValue.text === "string"
        ? [partValue.text]
        : partValue.text;
    totalTextLength += lines.reduce((length, line) => length + line.length, 0);
    hasLyrics ||= lines.some((line) => line.trim().length > 0);
  }

  return hasLyrics && totalTextLength <= 30000;
}

export function isCarolSongList(value: unknown): value is CarolSong[] {
  if (!Array.isArray(value) || !value.every(isCarolSong)) return false;
  return new Set(value.map((song) => song.slug)).size === value.length;
}
