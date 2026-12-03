"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Radio } from "lucide-react";
import Link from "next/link";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import { useCarolSession } from "@/hooks/useCarolSession";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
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
  const { session, connection, error, refresh, selectSong } = useCarolSession();
  const [slug, setSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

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
      !preview &&
      slug &&
      session?.activeSongId &&
      session.activeSongId !== slug
    ) {
      router.replace(
        `/carol/${session.activeSongId}${adminView ? "?admin=kidu" : ""}`,
      );
    }
  }, [adminView, preview, router, session?.activeSongId, slug]);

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
  const isLiveSong = !preview && session?.activeSongId === song.slug;
  const isLocalView = preview || !session?.activeSongId;
  const isLiveViewer = !adminView && Boolean(session?.activeSongId);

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
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 pb-24">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link
          href={adminView ? "/carol?admin=kidu" : "/carol"}
          className="rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground transition hover:bg-secondary"
        >
          Songbook
        </Link>
        {isLiveSong ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
            Live song
          </span>
        ) : (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-muted-foreground">
            Local preview
          </span>
        )}
      </div>

      <div className="mb-6">
        <CarolLeaderControls
          adminView={adminView}
          following={!preview && Boolean(session?.activeSongId)}
          session={session}
          connection={connection}
          error={error}
          onRefresh={refresh}
        />
      </div>

      {isLiveViewer && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:px-5"
        >
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2 text-primary">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connection === "connected"
                      ? "animate-pulse bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                  aria-hidden="true"
                />
                {connection === "connected" ? "Live Carol session" : "Carol session"}
              </p>
              <p className="mt-1 text-sm text-foreground">
                {preview
                  ? `Sachu selected ${sharedSong?.title ?? "a song"}; you’re browsing locally.`
                  : "You’re following Sachu’s song selection."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={exitLiveSession}
            className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:bg-secondary"
          >
            Exit live session
          </button>
        </div>
      )}

      {isLocalView && sharedSong && sharedSong.slug !== song.slug && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
          <p className="text-sm text-foreground">
            Live now: <span lang="ml" className="font-malayalam">{sharedSong.title}</span>
          </p>
          <Link
            href={`/carol/${sharedSong.slug}${adminView ? "?admin=kidu" : ""}`}
            className="rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            Return to live song
          </Link>
        </div>
      )}

      {actionError && (
        <p role="status" className="mb-4 text-sm text-destructive">
          {actionError}
        </p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.article
          key={song.slug}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.35 }}
        >
          <h1
            lang="ml"
            className="mb-8 text-center font-malayalam text-3xl font-semibold leading-tight text-foreground sm:text-4xl"
          >
            {song.title}
          </h1>

          <div className="space-y-5">
            {song.parts.map((part, index) => (
              <motion.section
                key={`${song.slug}-${index}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.3,
                  delay: reduceMotion ? 0 : Math.min(index * 0.06, 0.3),
                }}
                className="rounded-2xl border border-border bg-card/90 p-5 shadow-sm sm:p-7"
              >
                <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  {part.type === "chorus" ? "Chorus" : `Stanza ${index + 1}`}
                </h2>
                <pre
                  lang="ml"
                  className="whitespace-pre-wrap font-malayalam text-lg leading-[2.1] text-foreground/90 sm:text-xl"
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
    </main>
  );
}
