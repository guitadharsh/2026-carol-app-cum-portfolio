"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import CarolLiveReactions from "@/components/carol/CarolLiveReactions";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import { useCarolSession } from "@/hooks/useCarolSession";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import { consumeCarolForceFollow } from "@/lib/carol/follow-mode";
import { songs } from "@/lib/songs";

type SongPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    preview?: string | string[];
    admin?: string | string[];
  }>;
};

export default function SongPage({ params, searchParams }: SongPageProps) {
  const router = useRouter();
  const {
    session,
    forceFollowEnabled,
    connection,
    error,
    refresh,
    selectSong,
    stopBroadcast,
    forceFollow,
  } = useCarolSession();
  const [slug, setSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const wasLiveRef = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([params, searchParams]).then(([routeParams, query]) => {
      if (!active) return;
      setSlug(routeParams.slug);
      setPreview(query.preview === "1");
      setAdminView(query.admin === "kidu");
    });

    return () => {
      active = false;
    };
  }, [params, searchParams]);

  const song = songs.find((item) => item.slug === slug);

  useEffect(() => {
    if (
      !slug ||
      !session?.activeSongId ||
      !consumeCarolForceFollow(session)
    ) {
      return;
    }

    if (preview || session.activeSongId !== slug) {
      router.replace(
        `/carol/${session.activeSongId}${adminView ? "?admin=kidu" : ""}`,
      );
    }
  }, [adminView, preview, router, session, slug]);

  useEffect(() => {
    if (preview || !slug || !session) return;

    if (session.activeSongId === slug) {
      wasLiveRef.current = true;
      return;
    }

    if (!session.activeSongId) {
      if (wasLiveRef.current) {
        if (adminView && session.isLeader) return;
        router.replace(
          adminView ? "/carol?admin=kidu" : "/carol?browse=1",
        );
      }
      return;
    }

    if (session.activeSongId !== slug) {
      router.replace(
        `/carol/${session.activeSongId}${adminView ? "?admin=kidu" : ""}`,
      );
    }
  }, [adminView, preview, router, session, slug]);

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

  if (!slug) {
    return <p className="p-6 text-center text-muted-foreground">Loading song…</p>;
  }

  if (!song) {
    return (
      <main className="mx-auto min-h-screen max-w-2xl px-4 py-10 text-center">
        <p className="text-muted-foreground">That song could not be found.</p>
        <Link className="mt-4 inline-block text-primary underline" href="/carol">
          Return to the songbook
        </Link>
      </main>
    );
  }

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
      <div
        className={
          isLiveViewer ? "hidden" : "mb-5 flex items-center justify-between gap-3"
        }
      >
        <Link
          href={adminView ? "/carol?admin=kidu" : "/carol"}
          className="rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground transition hover:bg-secondary"
        >
          Songbook
        </Link>
      </div>

      {adminView && (
        <div className="mb-6">
          <CarolLeaderControls
            adminView={adminView}
            following={!preview && Boolean(session?.activeSongId)}
            session={session}
            connection={connection}
            error={error}
            onRefresh={refresh}
            onStopBroadcast={stopBroadcast}
            onForceFollow={forceFollow}
          />
        </div>
      )}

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
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.35 }}
          className={
            isLiveViewer
              ? "rounded-3xl border border-rose-500/30 bg-rose-500/[0.02] p-4 shadow-[0_0_0_4px_rgba(244,63,94,0.04)] sm:p-6"
              : ""
          }
        >
          {isLiveViewer && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-rose-500/15 pb-3 sm:mb-6 sm:pb-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="motion-reduce:animate-none animate-pulse rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-white">
                  LIVE
                </span>
                <span className="text-sm font-medium text-foreground">
                  Following Sachu’s song selection
                </span>
              </div>
              {forceFollowEnabled ? (
                <span className="text-xs font-medium text-primary">
                  Follow mode active
                </span>
              ) : (
                <button
                  type="button"
                  onClick={exitLiveSession}
                  className="text-xs font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                >
                  Exit live
                </button>
              )}
            </div>
          )}
          <h1
            lang="ml"
            className="mb-5 text-center font-malayalam text-2xl font-semibold leading-tight text-foreground sm:mb-8 sm:text-4xl"
          >
            {song.title}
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
          key={song.slug}
          songId={song.slug}
          isLeader={Boolean(session?.isLeader)}
        />
      )}
    </main>
  );
}
