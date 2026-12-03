"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import CarolLeaderControls from "@/components/carol/CarolLeaderControls";
import { useCarolSession } from "@/hooks/useCarolSession";
import { songs } from "@/lib/songs";

type SongPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export default function SongPage({ params, searchParams }: SongPageProps) {
  const router = useRouter();
  const { session, connection, error, refresh, selectSong } = useCarolSession();
  const [slug, setSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    Promise.all([params, searchParams]).then(([routeParams, query]) => {
      if (!active) return;
      setSlug(routeParams.slug);
      setPreview(query.preview === "1");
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
      router.replace(`/carol/${session.activeSongId}`);
    }
  }, [preview, router, session?.activeSongId, slug]);

  const openAsLeader = async (songId: string) => {
    setActionError(null);
    try {
      await selectSong(songId);
      router.replace(`/carol/${songId}`);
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

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 pb-24">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link
          href="/carol"
          className="rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground transition hover:bg-secondary"
        >
          Songbook
        </Link>
        {isLiveSong ? (
          <span className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
            Following live song
          </span>
        ) : (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-muted-foreground">
            Local preview
          </span>
        )}
      </div>

      <div className="mb-6">
        <CarolLeaderControls
          session={session}
          connection={connection}
          error={error}
          onRefresh={refresh}
        />
      </div>

      {isLocalView && sharedSong && sharedSong.slug !== song.slug && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
          <p className="text-sm text-foreground">
            Live now: <span lang="ml" className="font-malayalam">{sharedSong.title}</span>
          </p>
          <Link
            href={`/carol/${sharedSong.slug}`}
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

      {session?.isLeader && session.activeSongId !== song.slug && (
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
