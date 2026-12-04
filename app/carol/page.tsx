"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Plus, Radio, Search, Sparkles, X } from "lucide-react";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import CarolLiveTransition from "@/components/carol/CarolLiveTransition";
import CarolSongSuggestionEditor from "@/components/carol/CarolSongSuggestionEditor";
import CarolSongbookEditor from "@/components/carol/CarolSongbookEditor";
import CarolSongSuggester from "@/components/carol/CarolSongSuggester";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import {
  CAROL_LIVE_TRANSITION_DELAY_MS,
  CAROL_SESSION_KEY,
} from "@/lib/carol/constants";
import { consumeCarolForceFollow } from "@/lib/carol/follow-mode";
import { useCarolSession } from "@/hooks/useCarolSession";
import type { CarolSong } from "@/lib/carol/songbook-types";

const browsePreferenceKey = `carol-browse-locally:${CAROL_SESSION_KEY}`;
const newSongSuggestion: CarolSong = {
  slug: "new-song-suggestion",
  title: "",
  parts: [{ type: "stanza", text: "" }],
};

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
  const { songs } = useCarolSongbook();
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
  const [newSongSuggestionOpen, setNewSongSuggestionOpen] = useState(false);
  const suggestionsDialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const firstSearchResultRef = useRef<HTMLButtonElement>(null);
  const [liveNavigationSongId, setLiveNavigationSongId] = useState<string | null>(
    null,
  );
  const [openingSongId, setOpeningSongId] = useState<string | null>(null);
  const liveNavigationTargetRef = useRef<string | null>(null);
  const liveNavigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const liveNavigationDisplayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const sessionRef = useRef(session);
  const [following, setFollowing] = useState<boolean | null>(() => {
    return browse === "1" ? false : null;
  });

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const navigateToLiveSong = useCallback(
    (songId: string) => {
      if (liveNavigationTargetRef.current === songId) return;

      if (liveNavigationTimerRef.current) {
        clearTimeout(liveNavigationTimerRef.current);
      }
      if (liveNavigationDisplayTimerRef.current) {
        clearTimeout(liveNavigationDisplayTimerRef.current);
      }

      liveNavigationTargetRef.current = songId;
      liveNavigationDisplayTimerRef.current = setTimeout(() => {
        setLiveNavigationSongId(songId);
        liveNavigationDisplayTimerRef.current = null;
      }, 0);
      liveNavigationTimerRef.current = setTimeout(() => {
        liveNavigationTimerRef.current = null;
        if (sessionRef.current?.activeSongId !== songId) {
          liveNavigationTargetRef.current = null;
          setLiveNavigationSongId(null);
          return;
        }
        router.replace(`/carol/${songId}`);
      }, CAROL_LIVE_TRANSITION_DELAY_MS);
    },
    [router],
  );

  useEffect(
    () => () => {
      if (liveNavigationTimerRef.current) {
        clearTimeout(liveNavigationTimerRef.current);
      }
      if (liveNavigationDisplayTimerRef.current) {
        clearTimeout(liveNavigationDisplayTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (browse === "1") return;

    try {
      // Resolve the browser-only preference after hydration so server and client markup match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFollowing(sessionStorage.getItem(browsePreferenceKey) !== "true");
    } catch (storageError) {
      console.warn("Carol browse preference is unavailable:", storageError);
      setFollowing(true);
    }
  }, [browse]);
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
      following &&
      session?.activeSongId &&
      !isAdminView
    ) {
      navigateToLiveSong(session.activeSongId);
    }
  }, [following, isAdminView, navigateToLiveSong, session]);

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
      navigateToLiveSong(session.activeSongId);
    }
  }, [isAdminView, navigateToLiveSong, session]);

  const isLeader = session?.isLeader;
  const openSong = useCallback(
    async (songId: string) => {
      setActionError(null);
      const transitionStartedAt = Date.now();
      setOpeningSongId(songId);
      try {
        if (isAdminView && isLeader) {
          await selectSong(songId);
        }

        const remainingTransitionMs =
          CAROL_LIVE_TRANSITION_DELAY_MS - (Date.now() - transitionStartedAt);
        if (remainingTransitionMs > 0) {
          await new Promise<void>((resolve) =>
            setTimeout(resolve, remainingTransitionMs),
          );
        }

        if (isAdminView && isLeader) {
          router.push(`/carol/${songId}?admin=kidu`);
        } else {
          setBrowseLocally(true);
          router.push(`/carol/${songId}?preview=1`);
        }
      } catch (openError) {
        setOpeningSongId(null);
        throw openError;
      }
    },
    [isAdminView, isLeader, router, selectSong],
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
  const filteredSongs = songs
    .map((song, index) => ({ song, number: index + 1 }))
    .filter(
      ({ song }) =>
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
          className="group relative z-50 flex min-h-14 items-center gap-1 rounded-2xl border border-border/80 bg-card/90 px-2 py-1.5 shadow-sm transition-colors duration-200 hover:border-primary/30 focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10 sm:gap-2 sm:px-3"
        >
          <Search
            className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            aria-label="Search songs"
            lang="ml"
            aria-controls={
              showSearchSuggestions ? "carol-song-search-results" : undefined
            }
            placeholder="പാട്ട് തേടാം…"
            className="min-w-[4rem] flex-1 bg-transparent py-2.5 font-malayalam text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-lg"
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
                onClick={() => {
                  if (session?.activeSongId) {
                    navigateToLiveSong(session.activeSongId);
                  }
                  setBrowseLocally(false);
                }}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/15 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span className="hidden min-[500px]:inline">Follow live</span>
              </motion.button>
            )}
          </AnimatePresence>
          <button
            type="button"
            aria-label="ഏത് പാട്ട് പാടാം 🤔"
            aria-haspopup="dialog"
            aria-expanded={suggestionsOpen}
            aria-controls="carol-song-suggestions"
            title="ഏത് പാട്ട് പാടാം 🤔"
            onClick={() => setSuggestionsOpen(true)}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/15 bg-primary/5 px-2.5 text-xs font-semibold text-primary transition hover:border-primary/35 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span className="hidden font-malayalam min-[500px]:inline">
              ഏത് പാട്ട് പാടാം
            </span>
            <span aria-hidden="true" className="hidden min-[500px]:inline">
              🤔
            </span>
          </button>
          <button
            type="button"
            aria-label="Suggest a new song"
            aria-haspopup="dialog"
            title="Suggest a new song"
            onClick={() => setNewSongSuggestionOpen(true)}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/15 bg-primary/5 px-2.5 text-xs font-semibold text-primary transition hover:border-primary/35 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="min-[500px]:hidden">Add</span>
            <span className="hidden min-[500px]:inline">Add song</span>
          </button>
          {isAdminView && session?.isLeader && <CarolSongbookEditor />}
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
                      {filteredSongs.map(({ song, number }, index) => (
                        <li key={`${song.slug}-${number}`}>
                          <button
                            ref={index === 0 ? firstSearchResultRef : undefined}
                            type="button"
                            onClick={() => openSongWithFeedback(song.slug)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                aria-hidden="true"
                                className="w-7 shrink-0 font-mono text-[11px] font-medium tabular-nums tracking-[0.12em] text-primary/65"
                              >
                                {String(number).padStart(2, "0")}
                              </span>
                              <span
                                lang="ml"
                                className="truncate font-malayalam text-base font-medium text-foreground"
                              >
                                {song.title}
                              </span>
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

      <CarolSongSuggestionEditor
        key="new-song-submission"
        song={newSongSuggestion}
        isNew
        open={newSongSuggestionOpen}
        onClose={() => setNewSongSuggestionOpen(false)}
      />

      {(isAdminView || actionError) && (
        <div className="mt-4 space-y-4">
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
        </div>
      )}
      {!showSearchSuggestions && (
        <section aria-label="Carol songs" className="mt-6">
          <div className="divide-y divide-border/60">
            <AnimatePresence mode="popLayout">
              {filteredSongs.map(({ song, number }) => (
                <motion.button
                  key={`${song.slug}-${number}`}
                  type="button"
                  onClick={() => openSongWithFeedback(song.slug)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  layout
                  className="group flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="w-8 shrink-0 font-mono text-xs font-medium tabular-nums tracking-[0.14em] text-primary/65"
                    >
                      {String(number).padStart(2, "0")}
                    </span>
                    <span lang="ml" className="font-malayalam text-lg font-medium leading-relaxed text-foreground transition-colors group-hover:text-primary">
                      {song.title}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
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
        className="carol-picker-dialog m-auto h-[21rem] max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-3xl border border-border bg-background p-0 text-foreground shadow-2xl"
      >
        <div className="flex h-full min-h-0 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-sm sm:px-5">
            <h2
              id="carol-song-suggestions-title"
              lang="ml"
              className="font-malayalam text-xl font-medium text-foreground"
            >
              ഏത് പാട്ട് പാടാം 🤔
            </h2>
            <button
              type="button"
              aria-label="Close song suggestions"
              onClick={() => suggestionsDialogRef.current?.close()}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
            <CarolSongSuggester
              activeSongId={session?.activeSongId ?? null}
              isLeader={isAdminView && (session?.isLeader ?? false)}
              isOpen={suggestionsOpen}
              onOpenSong={openSong}
            />
          </div>
        </div>
      </dialog>
      <AnimatePresence>
        {openingSongId && (
          <CarolLiveTransition
            key={`opening-song-${openingSongId}`}
            songId={openingSongId}
            message={null}
          />
        )}
        {liveNavigationSongId && (
          <CarolLiveTransition
            key={liveNavigationSongId}
            songId={liveNavigationSongId}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
