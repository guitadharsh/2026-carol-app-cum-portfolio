export interface SuggestibleSong {
  slug: string;
  title: string;
}

export function suggestCarolSong<T extends SuggestibleSong>(
  songs: readonly T[],
  activeSongId: string | null,
  recentSongIds: readonly string[],
  random?: () => number,
): T | null;
