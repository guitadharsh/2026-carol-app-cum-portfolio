"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Radio, Search, Sparkles, X } from "lucide-react";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import CarolSongSuggester from "@/components/carol/CarolSongSuggester";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import {
  consumeCarolForceFollow,
  isCarolForceFollowEnabled,
} from "@/lib/carol/follow-mode";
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
  const {
    session,
    connection,
    error,
    refresh,
    selectSong,
    stopBroadcast,
    forceFollow,
  } = useCarolSession();
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suggestionsDialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const firstSearchResultRef = useRef<HTMLButtonElement>(null);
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
    const dialog = suggestionsDialogRef.current;
    if (!dialog) return;

    if (suggestionsOpen && !dialog.open) {
      dialog.showModal();
    } else if (!suggestionsOpen && dialog.open) {
      dialog.close();
    }
  }, [suggestionsOpen]);

  useEffect(() => {
    if (
      (following || isCarolForceFollowEnabled()) &&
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

  useEffect(() => {
    if (!session || !consumeCarolForceFollow(session)) return;

    try {
      sessionStorage.setItem(browsePreferenceKey, "false");
    } catch (storageError) {
      console.warn("Unable to save Carol follow preference:", storageError);
    }

    if (!isAdminView && session.activeSongId) {
      router.replace(`/carol/${session.activeSongId}`);
    }
  }, [isAdminView, router, session]);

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

  const openSongWithFeedback = (songId: string) => {
    void openSong(songId).catch((openError: unknown) => {
      setActionError(
        openError instanceof Error ? openError.message : "Unable to open the song.",
      );
    });
  };

  const searchTerm = query.trim();
  const normalizedQuery = searchTerm.toLowerCase().replace(/\s+/g, "-");
  const showSearchSuggestions = searchTerm.length > 0;
  const showFollowLive =
    !isAdminView && Boolean(session?.activeSongId) && following === false;
  const filteredSongs = songs.filter(
    (song) =>
      song.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      song.slug.toLowerCase().includes(normalizedQuery),
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-24">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 px-2 pb-4 pt-5 backdrop-blur-xl sm:px-0">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.26em] text-primary">
          CSI CHUNAPPARA CHRISTMAS 2026
        </p>
        <h1 className="mb-5 text-center font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          Carol Songbook
        </h1>
        <div
          role="search"
          aria-label="Search the Carol songbook"
          className="group relative z-50 flex min-h-14 items-center gap-2 rounded-2xl border border-border/80 bg-card/90 px-3 py-1.5 shadow-sm transition-colors duration-200 hover:border-primary/30 focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10"
        >
          <Search
            className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            aria-label="Search songs"
            aria-controls={
              showSearchSuggestions ? "carol-song-search-results" : undefined
            }
            placeholder="Search songs…"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-lg"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "ArrowDown" &&
                showSearchSuggestions &&
                filteredSongs.length > 0
              ) {
                event.preventDefault();
                firstSearchResultRef.current?.focus();
              } else if (event.key === "Escape" && showSearchSuggestions) {
                setQuery("");
              }
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear song search"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <AnimatePresence initial={false}>
            {showFollowLive && (
              <motion.button
                key="follow-live"
                type="button"
                aria-label="Follow the live song"
                title="Follow live"
                initial={{ opacity: 0, scale: 0.94, x: 8 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.94, x: 8 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                onClick={() => setBrowseLocally(false)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-primary/15 bg-primary/10 px-2.5 py-2 text-xs font-semibold text-primary transition hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span className="hidden min-[360px]:inline">Follow live</span>
                <span className="min-[360px]:hidden">Follow</span>
              </motion.button>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {showSearchSuggestions && (
              <motion.div
                key="search-results"
                id="carol-song-search-results"
                role="region"
                aria-label="Song search suggestions"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[min(45dvh,20rem)] overflow-y-auto rounded-2xl border border-border bg-popover/95 p-1.5 text-popover-foreground shadow-xl backdrop-blur-xl"
              >
                {filteredSongs.length > 0 ? (
                  <>
                    <ul className="space-y-0.5">
                      {filteredSongs.map((song, index) => (
                        <li key={song.slug}>
                          <button
                            ref={index === 0 ? firstSearchResultRef : undefined}
                            type="button"
                            onClick={() => openSongWithFeedback(song.slug)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                          >
                            <span
                              lang="ml"
                              className="truncate font-malayalam text-base font-medium text-foreground"
                            >
                              {song.title}
                            </span>
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p
                      role="status"
                      aria-live="polite"
                      className="border-t border-border/70 px-3 py-2 text-[11px] text-muted-foreground"
                    >
                      {filteredSongs.length}{" "}
                      {filteredSongs.length === 1 ? "song found" : "songs found"}
                    </p>
                  </>
                ) : (
                  <p
                    role="status"
                    className="px-4 py-6 text-center text-sm text-muted-foreground"
                  >
                    No songs found. Try another search.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <div className="mt-5 space-y-4">
        {isAdminView && (
          <CarolLeaderControls
            adminView={isAdminView}
            following={following ?? true}
            session={session}
            connection={connection}
            error={error}
            onRefresh={refresh}
            onStopBroadcast={stopBroadcast}
            onForceFollow={forceFollow}
          />
        )}
        {actionError && (
          <p role="status" className="text-sm text-destructive">
            {actionError}
          </p>
        )}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={suggestionsOpen}
          aria-controls="carol-song-suggestions"
          onClick={() => setSuggestionsOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-card/75 px-3 py-2.5 text-left shadow-sm transition hover:border-primary/30 hover:bg-card sm:px-4"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">
                Song picker
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                Get a suggestion from the songbook
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary sm:text-sm">
            Open
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      </div>

      {!showSearchSuggestions && (
        <section aria-label="Carol songs" className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-medium text-foreground">
              All songs
            </h2>
            <p className="text-xs text-muted-foreground">
              {isAdminView && session?.isLeader
                ? "Selecting a song broadcasts it to everyone."
                : "Select a song to view its lyrics."}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {filteredSongs.map((song) => (
                <motion.button
                  key={song.slug}
                  type="button"
                  onClick={() => openSongWithFeedback(song.slug)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  layout
                  className="group rounded-2xl border border-border bg-card/90 p-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
                >
                  <span lang="ml" className="font-malayalam text-lg font-medium leading-relaxed text-foreground">
                    {song.title}
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        </section>
      )}

      <dialog
        id="carol-song-suggestions"
        ref={suggestionsDialogRef}
        aria-labelledby="carol-song-suggestions-title"
        onClose={() => setSuggestionsOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        className="carol-picker-dialog m-auto w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-3xl border border-border bg-background p-0 text-foreground shadow-2xl"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-sm sm:px-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Carol songbook
              </p>
              <h2
                id="carol-song-suggestions-title"
                className="mt-1 font-serif text-xl font-medium text-foreground"
              >
                Song suggestions
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close song suggestions"
              onClick={() => suggestionsDialogRef.current?.close()}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>
          <div className="min-h-0 overflow-y-auto p-3 sm:p-5">
            <CarolSongSuggester
              activeSongId={session?.activeSongId ?? null}
              isLeader={isAdminView && (session?.isLeader ?? false)}
              onOpenSong={openSong}
            />
          </div>
        </div>
      </dialog>
    </main>
  );
}
