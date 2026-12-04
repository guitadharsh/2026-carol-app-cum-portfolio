"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import CarolLiveTransition from "@/components/carol/CarolLiveTransition";
import CarolLiveReactions from "@/components/carol/CarolLiveReactions";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import CarolSongSuggestionEditor from "@/components/carol/CarolSongSuggestionEditor";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import { useCarolSession } from "@/hooks/useCarolSession";
import {
  CAROL_LIVE_TRANSITION_DELAY_MS,
  CAROL_SESSION_KEY,
} from "@/lib/carol/constants";
import { consumeCarolForceFollow } from "@/lib/carol/follow-mode";

type SongPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    preview?: string | string[];
    admin?: string | string[];
  }>;
};

function decodeRouteSlug(routeSlug: string): string {
  try {
    return decodeURIComponent(routeSlug);
  } catch (error) {
    if (error instanceof URIError) return routeSlug;
    throw error;
  }
}

export default function SongPage({ params, searchParams }: SongPageProps) {
  const routeParams = use(params);
  const query = use(searchParams);
  const slug = decodeRouteSlug(routeParams.slug);
  const preview = query.preview === "1";
  const adminView = query.admin === "kidu";
  const router = useRouter();
  const { songs, loading: songbookLoading } = useCarolSongbook();
  const {
    session,
    connection,
    loading: sessionLoading,
    error,
    refresh,
    selectSong,
    stopBroadcast,
    forceFollow,
  } = useCarolSession();
  const [actionError, setActionError] = useState<string | null>(null);
  const [suggestionEditorOpen, setSuggestionEditorOpen] = useState(false);
  const [liveNavigationSongId, setLiveNavigationSongId] = useState<string | null>(
    null,
  );
  const reduceMotion = useReducedMotion();
  const wasLiveRef = useRef(false);
  const keepPageAfterStopRef = useRef(false);
  const sessionRef = useRef(session);
  const liveNavigationTargetRef = useRef<string | null>(null);
  const songNumberTapRef = useRef({ count: 0, lastTappedAt: 0 });
  const liveNavigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const liveNavigationDisplayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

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
        router.replace(
          `/carol/${songId}${adminView ? "?admin=kidu" : ""}`,
        );
      }, CAROL_LIVE_TRANSITION_DELAY_MS);
    },
    [adminView, router],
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

  const stopBroadcastAndStay = async () => {
    keepPageAfterStopRef.current = true;
    try {
      await stopBroadcast();
    } catch (stopError) {
      keepPageAfterStopRef.current = false;
      throw stopError;
    }
  };

  const song = songs.find((item) => item.slug === slug);
  const openSuggestionEditorAfterTripleTap = () => {
    const now = Date.now();
    const previous = songNumberTapRef.current;
    const count =
      now - previous.lastTappedAt <= 1200 ? previous.count + 1 : 1;
    songNumberTapRef.current = { count, lastTappedAt: now };

    if (count === 3) {
      songNumberTapRef.current = { count: 0, lastTappedAt: 0 };
      setSuggestionEditorOpen(true);
    }
  };

  useEffect(() => {
    if (!liveNavigationSongId || slug !== liveNavigationSongId) return;

    const timer = setTimeout(() => {
      liveNavigationTargetRef.current = null;
      setLiveNavigationSongId(null);
    }, 350);
    return () => clearTimeout(timer);
  }, [liveNavigationSongId, slug]);

  useEffect(() => {
    if (
      !slug ||
      !session?.activeSongId ||
      !consumeCarolForceFollow(session)
    ) {
      return;
    }

    if (preview || session.activeSongId !== slug) {
      navigateToLiveSong(session.activeSongId);
    }
  }, [adminView, navigateToLiveSong, preview, session, slug]);

  useEffect(() => {
    if (preview || !slug || !session) return;

    if (session.activeSongId === slug) {
      wasLiveRef.current = true;
      keepPageAfterStopRef.current = false;
      return;
    }

    if (!session.activeSongId) {
      if (wasLiveRef.current) {
        if (keepPageAfterStopRef.current) {
          keepPageAfterStopRef.current = false;
          wasLiveRef.current = false;
          return;
        }
        if (adminView && session.isLeader) return;
        router.replace(
          adminView ? "/carol?admin=kidu" : "/carol?browse=1",
        );
      }
      return;
    }

    if (session.activeSongId !== slug) {
      navigateToLiveSong(session.activeSongId);
    }
  }, [adminView, navigateToLiveSong, preview, router, session, slug]);

  const openAsLeader = async (songId: string) => {
    setActionError(null);
    try {
      await selectSong(songId);
      router.replace(`/carol/${songId}?admin=kidu`);
    } catch (selectionError) {
      setActionError(
        selectionError instanceof Error
          ? selectionError.message
          : "Unable to broadcast this song.",
      );
    }
  };

  if (!song) {
    if (songbookLoading) {
      return (
        <main
          role="status"
          className="grid min-h-screen place-items-center text-muted-foreground"
        >
          <LoaderCircle
            className="h-7 w-7 animate-spin text-primary motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span className="sr-only">Loading song</span>
        </main>
      );
    }

    return (
      <main className="mx-auto min-h-screen max-w-2xl px-4 py-10 text-center">
        <p className="text-muted-foreground">That song could not be found.</p>
        <Link className="mt-4 inline-block text-primary underline" href="/carol">
          Return to the songbook
        </Link>
      </main>
    );
  }

  const songNumber = songs.findIndex((item) => item.slug === song.slug) + 1;
  const sharedSong = songs.find((item) => item.slug === session?.activeSongId);
  const isLocalView = preview || !session?.activeSongId;
  const showLiveSongNotice = Boolean(
    isLocalView &&
      session?.activeSongId &&
      sharedSong &&
      sharedSong.slug !== song.slug,
  );
  const isLiveViewer =
    !adminView && !preview && session?.activeSongId === song.slug;
  const canReactLive =
    !preview &&
    session?.activeSongId === song.slug &&
    (!adminView || session.isLeader);
  const waitingForLiveSong =
    !adminView &&
    !preview &&
    (sessionLoading ||
      Boolean(session?.activeSongId && session.activeSongId !== song.slug));

  if (waitingForLiveSong) {
    return (
      <CarolLiveTransition
        songId={session?.activeSongId ?? song.slug}
      />
    );
  }

  const exitLiveSession = () => {
    try {
      sessionStorage.setItem(
        `carol-browse-locally:${CAROL_SESSION_KEY}`,
        "true",
      );
    } catch (storageError) {
      console.warn("Unable to save Carol browse preference:", storageError);
    }
    router.push("/carol?browse=1");
  };

  return (
    <main
      className={
        isLiveViewer
          ? "carol-live-page mx-auto w-full max-w-3xl px-3 sm:px-4"
          : "mx-auto min-h-screen max-w-3xl px-4 py-8 pb-24"
      }
    >
      <AnimatePresence initial={false}>
        {!isLiveViewer && (
          <motion.div
            key="songbook-nav"
            initial={reduceMotion ? false : { opacity: 0, y: -6, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}
            className="sticky top-0 z-30 -mx-4 border-b border-border/20 bg-background/65 px-4 py-2 backdrop-blur-[2px]"
          >
            <div
              className={
                adminView
                  ? "flex min-w-0 items-center gap-1.5 overflow-hidden rounded-2xl border border-border/70 bg-card/65 px-2 py-1.5"
                  : "flex items-center justify-between gap-3"
              }
            >
              <Link
                aria-label="Back to songbook"
                href={adminView ? "/carol?admin=kidu" : "/carol"}
                className={
                  adminView
                    ? "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-secondary"
                    : "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-sm text-foreground transition hover:bg-secondary"
                }
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Link>
              {adminView && (
                <div className="min-w-0 flex-1">
                  {sessionLoading ? (
                    <div aria-hidden="true" className="h-8 min-w-24" />
                  ) : (
                    <CarolLeaderControls
                      adminView={adminView}
                      following={!preview && Boolean(session?.activeSongId)}
                      session={session}
                      connection={connection}
                      error={error}
                      onRefresh={refresh}
                      onStopBroadcast={stopBroadcast}
                      onStopLive={stopBroadcastAndStay}
                      onForceFollow={forceFollow}
                      showActiveSong={false}
                      integrated
                    />
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {showLiveSongNotice && sharedSong && (
          <motion.div
            key={`live-song-${sharedSong.slug}`}
            layout
            initial={reduceMotion ? false : { opacity: 0, y: 8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Sachu is currently playing{" "}
              <span lang="ml" className="font-malayalam text-foreground">
                {sharedSong.title}
              </span>
              .{" "}
              <Link
                href={`/carol/${sharedSong.slug}${adminView ? "?admin=kidu" : ""}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Go to live song
              </Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {actionError && (
        <p role="status" className="mb-4 text-sm text-destructive">
          {actionError}
        </p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.article
          key={song.slug}
          layout="position"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeOut" }}
          className={
            isLiveViewer
              ? "rounded-3xl border border-rose-500/30 bg-rose-500/[0.02] p-4 shadow-[0_0_0_4px_rgba(244,63,94,0.04)] sm:p-6"
              : ""
          }
        >
          <AnimatePresence initial={false}>
            {isLiveViewer && (
              <motion.div
                key="live-status"
                initial={reduceMotion ? false : { opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6, height: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-rose-500/15 pb-3 sm:mb-6 sm:pb-4"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="motion-reduce:animate-none animate-pulse rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-white">
                      LIVE
                    </span>
                    <div className="text-sm font-medium text-foreground">
                      <p lang="ml" className="font-malayalam">
                        ഒന്നും നോക്കേണ്ട,  കൂടെ പാടി കേറിക്കോ!!!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={exitLiveSession}
                    className="text-xs font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    Exit live
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <h1
            lang="ml"
            className="mb-5 flex flex-col items-center gap-2 text-center font-malayalam text-2xl font-semibold leading-tight text-foreground sm:mb-8 sm:text-4xl"
          >
            <button
              type="button"
              aria-label={`Song ${String(songNumber).padStart(2, "0")}. Tap three times to suggest a correction.`}
              onClick={openSuggestionEditorAfterTripleTap}
              className="grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-8 items-center justify-center rounded-full border border-primary/35 bg-primary/10 font-mono text-xs font-semibold tabular-nums text-primary shadow-sm transition-colors hover:border-primary/55 hover:bg-primary/15 sm:size-9 sm:text-sm"
              >
                {String(songNumber).padStart(2, "0")}
              </span>
            </button>
            <span lang="en" className="sr-only">
              Song {String(songNumber).padStart(2, "0")}:{" "}
            </span>
            <span>{song.title}</span>
          </h1>

          <div className="space-y-3 sm:space-y-5">
            {song.parts.map((part, index) => (
              <motion.section
                key={`${song.slug}-${index}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.3,
                  delay: reduceMotion ? 0 : Math.min(index * 0.06, 0.3),
                }}
                className="rounded-xl border border-border bg-card/90 p-4 shadow-sm sm:rounded-2xl sm:p-7"
              >
                <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  {part.type === "chorus" ? "Chorus" : `Stanza ${index + 1}`}
                </h2>
                <pre
                  lang="ml"
                  className="whitespace-pre-wrap font-malayalam text-lg leading-[1.9] text-foreground/90 sm:text-xl sm:leading-[2.1]"
                >
                  {Array.isArray(part.text) ? part.text.join("\n") : part.text}
                </pre>
              </motion.section>
            ))}
          </div>
        </motion.article>
      </AnimatePresence>

      <CarolSongSuggestionEditor
        key={`song-suggestion-editor-${song.slug}`}
        song={song}
        open={suggestionEditorOpen}
        onClose={() => setSuggestionEditorOpen(false)}
      />

      {adminView && session?.isLeader && session.activeSongId !== song.slug && (
        <button
          type="button"
          onClick={() => void openAsLeader(song.slug)}
          className="mt-6 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          Broadcast this song
        </button>
      )}
      {canReactLive && (
        <CarolLiveReactions
          key={`live-reactions-${song.slug}`}
          songId={song.slug}
          isLeader={Boolean(session?.isLeader)}
        />
      )}
      <AnimatePresence>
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
