"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import CarolSongSuggester from "@/components/carol/CarolSongSuggester";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import { songs } from "@/lib/songs";
import { useCarolSession } from "@/hooks/useCarolSession";

const browsePreferenceKey = `carol-browse-locally:${CAROL_SESSION_KEY}`;

type SongIndexPageProps = {
  searchParams: Promise<{
    admin?: string | string[];
    browse?: string | string[];
  }>;
};

export default function SongIndexPage({ searchParams }: SongIndexPageProps) {
  const { admin, browse } = use(searchParams);
  const isAdminView = admin === "kidu";
  const router = useRouter();
  const { session, connection, error, refresh, selectSong } = useCarolSession();
  const [query, setQuery] = useState("");
  const [following, setFollowing] = useState<boolean | null>(() => {
    if (browse === "1") return false;
    if (typeof window === "undefined") return null;
    try {
      return sessionStorage.getItem(browsePreferenceKey) !== "true";
    } catch (storageError) {
      console.warn("Carol browse preference is unavailable:", storageError);
      return true;
    }
  });
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (
      following &&
      session?.activeSongId &&
      !isAdminView
    ) {
      router.replace(`/carol/${session.activeSongId}`);
    }
  }, [following, isAdminView, router, session]);

  const setBrowseLocally = (browseLocally: boolean) => {
    setFollowing(!browseLocally);
    try {
      sessionStorage.setItem(browsePreferenceKey, String(browseLocally));
    } catch (storageError) {
      console.warn("Unable to save Carol browse preference:", storageError);
    }
  };

  const openSong = useCallback(
    async (songId: string) => {
      setActionError(null);
      if (isAdminView && session?.isLeader) {
        await selectSong(songId);
        router.push(`/carol/${songId}?admin=kidu`);
        return;
      }

      setBrowseLocally(true);
      router.push(`/carol/${songId}?preview=1`);
    },
    [isAdminView, router, selectSong, session?.isLeader],
  );

  const normalizedQuery = query.toLowerCase().replace(/\s+/g, "-");
  const filteredSongs = songs.filter(
    (song) =>
      song.title.toLowerCase().includes(query.toLowerCase()) ||
      song.slug.toLowerCase().includes(normalizedQuery),
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-24">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 px-2 pb-4 pt-5 backdrop-blur-xl sm:px-0">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.26em] text-primary">
          Seasonal collection
        </p>
        <h1 className="mb-5 text-center font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          Carol Songbook
        </h1>
        <input
          aria-label="Search songs"
          placeholder="Search songs…"
          className="w-full rounded-2xl border border-input bg-card p-3.5 text-base text-foreground shadow-sm transition placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring sm:text-lg"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>

      <div className="mt-5 space-y-4">
        <CarolLeaderControls
          adminView={isAdminView}
          following={following ?? true}
          session={session}
          connection={connection}
          error={error}
          onRefresh={refresh}
        />
        {session?.activeSongId && !(isAdminView && session.isLeader) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
            <p className="text-sm text-foreground">
              {following
                ? "You’re following Sachu’s song selection."
                : "Local browsing is paused; the shared song will not change."}
            </p>
            <button
              type="button"
              onClick={() => setBrowseLocally(Boolean(following))}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-primary transition hover:bg-secondary"
            >
              {following ? "Browse songs" : "Follow live"}
            </button>
          </div>
        )}
        {actionError && (
          <p role="status" className="text-sm text-destructive">
            {actionError}
          </p>
        )}
        <CarolSongSuggester
          activeSongId={session?.activeSongId ?? null}
          isLeader={isAdminView && (session?.isLeader ?? false)}
          onOpenSong={openSong}
        />
      </div>

      <section aria-label="Carol songs" className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-medium text-foreground">
            All songs
          </h2>
          <p className="text-xs text-muted-foreground">
            {isAdminView && session?.isLeader
              ? "Selecting a song broadcasts it to everyone."
              : "Open a song to preview it locally."}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {filteredSongs.map((song) => (
              <motion.button
                key={song.slug}
                type="button"
                onClick={() => {
                  void openSong(song.slug).catch((openError: unknown) => {
                    setActionError(
                      openError instanceof Error
                        ? openError.message
                        : "Unable to open the song.",
                    );
                  });
                }}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                layout
                className="group rounded-2xl border border-border bg-card/90 p-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
              >
                <span lang="ml" className="block font-malayalam text-lg font-medium leading-relaxed text-foreground">
                  {song.title}
                </span>
                <span className="mt-2 block text-xs text-muted-foreground transition group-hover:text-primary">
                  {isAdminView && session?.isLeader
                    ? "Broadcast song"
                    : "Preview locally"}
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        {filteredSongs.length === 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-12 text-center text-lg text-muted-foreground"
          >
            No songs found.
          </motion.p>
        )}
      </section>
    </main>
  );
}
