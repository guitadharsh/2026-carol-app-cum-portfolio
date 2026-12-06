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

interface SongbookContextValue {
  songs: CarolSong[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveSong: (song: CarolSong, originalSlug?: string) => Promise<void>;
}

const SongbookContext = createContext<SongbookContextValue | null>(null);

export function CarolSongbookProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<CarolSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

        setSongs(payload.songs);
        setError(null);
      } catch (loadError) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Unable to load saved songs.";
        setError(message);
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

      setSongs(payload.songs);
      setError(null);
      setLoading(false);
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.removeItem("carol-songbook-cache-v1");
    } catch (storageError) {
      console.warn("Unable to clear the retired Carol songbook cache:", storageError);
    }

    void refresh().catch((loadError: unknown) => {
      console.error("Unable to load the Carol songbook:", loadError);
    });

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void refresh().catch((loadError: unknown) => {
          console.error("Unable to refresh the Carol songbook:", loadError);
        });
      }
    };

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
