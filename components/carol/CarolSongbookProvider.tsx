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
import { songs as defaultSongs } from "@/lib/songs";
import { getCarolSupabaseClient } from "@/lib/carol/supabase-browser";
import {
  isCarolSongList,
  type CarolSong,
} from "@/lib/carol/songbook-types";

const songbookCacheKey = "carol-songbook-cache-v1";
const syncIntervalMs = 24 * 60 * 60 * 1000;

interface SongbookCache {
  version: 1;
  songs: CarolSong[];
  lastCheckedAt: number;
}

interface SongbookContextValue {
  songs: CarolSong[];
  loading: boolean;
  syncing: boolean;
  refresh: () => Promise<void>;
  saveSong: (song: CarolSong) => Promise<void>;
}

const SongbookContext = createContext<SongbookContextValue | null>(null);

function isSongbookCache(value: unknown): value is SongbookCache {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const cache = value as Record<string, unknown>;
  return (
    cache.version === 1 &&
    isCarolSongList(cache.songs) &&
    typeof cache.lastCheckedAt === "number" &&
    Number.isFinite(cache.lastCheckedAt)
  );
}

function storeSongbookCache(cache: SongbookCache): void {
  try {
    localStorage.setItem(songbookCacheKey, JSON.stringify(cache));
  } catch (storageError) {
    console.warn("Unable to cache the Carol songbook:", storageError);
  }
}

export function CarolSongbookProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<CarolSong[]>(defaultSongs);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const songsRef = useRef(songs);
  const cacheRef = useRef<SongbookCache | null>(null);
  const syncPromiseRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback((): Promise<void> => {
    if (syncPromiseRef.current) return syncPromiseRef.current;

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

        const syncedAt = Date.now();
        const nextCache: SongbookCache = {
          version: 1,
          songs: payload.songs,
          lastCheckedAt: syncedAt,
        };
        songsRef.current = payload.songs;
        cacheRef.current = nextCache;
        setSongs(payload.songs);
        storeSongbookCache(nextCache);
      } catch (loadError) {
        const checkedAt = Date.now();
        const nextCache: SongbookCache = {
          version: 1,
          songs: songsRef.current,
          lastCheckedAt: checkedAt,
        };
        cacheRef.current = nextCache;
        storeSongbookCache(nextCache);
        throw loadError instanceof Error
          ? loadError
          : new Error("Unable to load saved songs.");
      } finally {
        setLoading(false);
        setSyncing(false);
        syncPromiseRef.current = null;
      }
    })();

    syncPromiseRef.current = request;
    return request;
  }, []);

  const saveSong = useCallback(async (song: CarolSong) => {
    const response = await fetch("/api/carol/songs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ song }),
    });
    const payload = (await response.json()) as {
      songs?: unknown;
      error?: string;
    };

    if (!response.ok || !isCarolSongList(payload.songs)) {
      throw new Error(payload.error ?? "Unable to save this song.");
    }

    const savedAt = Date.now();
    const nextCache: SongbookCache = {
      version: 1,
      songs: payload.songs,
      lastCheckedAt: savedAt,
    };
    songsRef.current = payload.songs;
    cacheRef.current = nextCache;
    setSongs(payload.songs);
    setLoading(false);
    storeSongbookCache(nextCache);
  }, []);

  useEffect(() => {
    let cached: SongbookCache | null = null;

    try {
      const serialized = localStorage.getItem(songbookCacheKey);
      if (serialized) {
        const parsed: unknown = JSON.parse(serialized);
        if (isSongbookCache(parsed)) {
          cached = parsed;
        } else {
          localStorage.removeItem(songbookCacheKey);
        }
      }
    } catch (storageError) {
      console.warn("Unable to read the cached Carol songbook:", storageError);
    }

    if (cached) {
      songsRef.current = cached.songs;
      cacheRef.current = cached;
      setSongs(cached.songs);
      setLoading(false);
    } else {
      const fallbackCache: SongbookCache = {
        version: 1,
        songs: defaultSongs,
        lastCheckedAt: 0,
      };
      cacheRef.current = fallbackCache;
      storeSongbookCache(fallbackCache);
    }

    const now = Date.now();
    const cacheIsFresh =
      cached !== null &&
      cached.lastCheckedAt <= now &&
      now - cached.lastCheckedAt < syncIntervalMs;

    if (!cacheIsFresh) {
      void refresh().catch((syncError: unknown) => {
        console.warn("Unable to sync the Carol songbook:", syncError);
      });
    }
  }, [refresh]);

  useEffect(() => {
    const supabase = getCarolSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel("carol-songbook-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "carol_song_overrides",
        },
        () => {
          void refresh().catch((syncError: unknown) => {
            console.warn("Unable to refresh the updated Carol songbook:", syncError);
          });
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn(`Carol songbook realtime connection: ${status}`);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ songs, loading, syncing, refresh, saveSong }),
    [songs, loading, syncing, refresh, saveSong],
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
