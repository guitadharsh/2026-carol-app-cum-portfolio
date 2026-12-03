/**
 * @template {{ slug: string, title: string }} T
 * @param {readonly T[]} songs
 * @param {string | null} activeSongId
 * @param {readonly string[]} recentSongIds
 * @param {() => number} [random]
 * @returns {T | null}
 */
export function suggestCarolSong(
  songs,
  activeSongId,
  recentSongIds,
  random = Math.random,
) {
  const available = songs.filter((song) => song.slug !== activeSongId);
  if (available.length === 0) return null;

  const recent = new Set(recentSongIds);
  let candidates = available.filter((song) => !recent.has(song.slug));

  if (candidates.length === 0) {
    candidates = available;
  }

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(
      index,
      Math.floor(random() * (index + 1)),
    );
    [candidates[index], candidates[swapIndex]] = [
      candidates[swapIndex],
      candidates[index],
    ];
  }

  return candidates[0] ?? null;
}
