"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  isCarolSongList,
  type CarolSong,
} from "@/lib/carol/songbook-types";

const songbookCacheKey = "carol-songbook-cache-v2";
const legacySongbookCacheKey = "carol-songbook-cache-v1";
const songbookCacheDurationMs = 24 * 60 * 60 * 1000;

interface SongbookCache {
  version: 1 | 2;
  songs: CarolSong[];
  lastCheckedAt: number;
}

interface SongbookContextValue {
  songs: CarolSong[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveSong: (song: CarolSong, originalSlug?: string) => Promise<void>;
}

const SongbookContext = createContext<SongbookContextValue | null>(null);

function isSongbookCache(value: unknown): value is SongbookCache {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const cache = value as Record<string, unknown>;
  return (
    (cache.version === 1 || cache.version === 2) &&
    isCarolSongList(cache.songs) &&
    typeof cache.lastCheckedAt === "number" &&
    Number.isFinite(cache.lastCheckedAt)
  );
}

function storeSongbookCache(songs: CarolSong[], lastCheckedAt: number): void {
  try {
    localStorage.setItem(
      songbookCacheKey,
      JSON.stringify({ version: 2, songs, lastCheckedAt }),
    );
    localStorage.removeItem(legacySongbookCacheKey);
  } catch (storageError) {
    console.warn("Unable to save the Carol songbook cache:", storageError);
  }
}

export function CarolSongbookProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<CarolSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const songsRef = useRef(songs);
  const lastCheckedAtRef = useRef<number | null>(null);
  const refreshPromiseRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback((): Promise<void> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const request = (async () => {
      setSyncing(true);
      try {
        const response = await fetch("/api/carol/songs", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          songs?: unknown;
          error?: string;
        };

        if (!response.ok || !isCarolSongList(payload.songs)) {
          throw new Error(payload.error ?? "Unable to load saved songs.");
        }

        const checkedAt = Date.now();
        songsRef.current = payload.songs;
        lastCheckedAtRef.current = checkedAt;
        setSongs(payload.songs);
        setError(null);
        storeSongbookCache(payload.songs, checkedAt);
      } catch (loadError) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Unable to load saved songs.";
        setError(songsRef.current.length === 0 ? message : null);
        throw new Error(message);
      } finally {
        setLoading(false);
        setSyncing(false);
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = request;
    return request;
  }, []);

  const saveSong = useCallback(
    async (song: CarolSong, originalSlug?: string) => {
      const response = await fetch("/api/carol/songs", {
        method: "PUT",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song, originalSlug }),
      });
      const payload = (await response.json()) as {
        songs?: unknown;
        error?: string;
      };

      if (!response.ok || !isCarolSongList(payload.songs)) {
        throw new Error(payload.error ?? "Unable to save this song.");
      }

      const checkedAt = Date.now();
      songsRef.current = payload.songs;
      lastCheckedAtRef.current = checkedAt;
      setSongs(payload.songs);
      setError(null);
      setLoading(false);
      storeSongbookCache(payload.songs, checkedAt);
    },
    [],
  );

  useEffect(() => {
    let cached: SongbookCache | null = null;
    try {
      const serialized =
        localStorage.getItem(songbookCacheKey) ??
        localStorage.getItem(legacySongbookCacheKey);
      if (serialized) {
        const parsed: unknown = JSON.parse(serialized);
        if (isSongbookCache(parsed)) {
          cached = parsed;
          songsRef.current = parsed.songs;
          lastCheckedAtRef.current = parsed.lastCheckedAt;
          setSongs(parsed.songs);
          setLoading(false);
          if (parsed.version === 1) {
            storeSongbookCache(parsed.songs, parsed.lastCheckedAt);
          }
        } else {
          localStorage.removeItem(songbookCacheKey);
          localStorage.removeItem(legacySongbookCacheKey);
        }
      }
    } catch (storageError) {
      console.warn("Unable to read the cached Carol songbook:", storageError);
    }

    const cacheIsFresh =
      cached !== null &&
      cached.lastCheckedAt <= Date.now() &&
      Date.now() - cached.lastCheckedAt < songbookCacheDurationMs;

    const refreshWhenVisible = () => {
      const lastCheckedAt = lastCheckedAtRef.current;
      const needsRefresh =
        lastCheckedAt === null ||
        lastCheckedAt > Date.now() ||
        Date.now() - lastCheckedAt >= songbookCacheDurationMs;

      if (document.visibilityState === "visible" && needsRefresh) {
        void refresh().catch((loadError: unknown) => {
          console.error("Unable to refresh the Carol songbook:", loadError);
        });
      }
    };

    if (!cacheIsFresh) refreshWhenVisible();

    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () =>
      document.removeEventListener("visibilitychange", refreshWhenVisible);
  }, [refresh]);

  const value = useMemo(
    () => ({ songs, loading, syncing, error, refresh, saveSong }),
    [songs, loading, syncing, error, refresh, saveSong],
  );

  return (
    <SongbookContext.Provider value={value}>
      {children}
    </SongbookContext.Provider>
  );
}

export function useCarolSongbook(): SongbookContextValue {
  const value = useContext(SongbookContext);
  if (!value) {
    throw new Error("useCarolSongbook must be used within CarolSongbookProvider.");
  }
  return value;
}
