"use client";

import { use, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import CarolSongSuggestionEditor from "@/components/carol/CarolSongSuggestionEditor";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import { CAROL_SONGBOOK_NAVIGATION_KEY } from "@/lib/carol/constants";

type SongPageProps = {
  params: Promise<{ slug: string }>;
};

function decodeRouteSlug(routeSlug: string): string {
  try {
    return decodeURIComponent(routeSlug);
  } catch (error) {
    if (error instanceof URIError) return routeSlug;
    throw error;
  }
}

export default function SongPage({ params }: SongPageProps) {
  const { slug: routeSlug } = use(params);
  const slug = decodeRouteSlug(routeSlug);
  const router = useRouter();
  const { songs, loading: songbookLoading, error } = useCarolSongbook();
  const [suggestionEditorOpen, setSuggestionEditorOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const songNumberTapRef = useRef({ count: 0, lastTappedAt: 0 });
  const returnNavigationRef = useRef<{
    slug: string;
    returnPath: string;
  } | null>(null);
  const historyEntryUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (returnNavigationRef.current?.slug !== slug) {
      returnNavigationRef.current = null;
      try {
        const serialized = sessionStorage.getItem(
          CAROL_SONGBOOK_NAVIGATION_KEY,
        );
        if (serialized) {
          const parsed: unknown = JSON.parse(serialized);
          if (
            typeof parsed === "object" &&
            parsed !== null &&
            !Array.isArray(parsed)
          ) {
            const navigation = parsed as Record<string, unknown>;
            const returnUrl =
              typeof navigation.returnPath === "string"
                ? new URL(navigation.returnPath, window.location.origin)
                : null;
            if (
              navigation.slug === slug &&
              typeof navigation.createdAt === "number" &&
              Date.now() - navigation.createdAt < 30_000 &&
              returnUrl?.origin === window.location.origin &&
              returnUrl.pathname === "/carol"
            ) {
              returnNavigationRef.current = {
                slug,
                returnPath: `${returnUrl.pathname}${returnUrl.search}`,
              };
            }
          }
          sessionStorage.removeItem(CAROL_SONGBOOK_NAVIGATION_KEY);
        }
      } catch (storageError) {
        console.warn("Unable to read Carol navigation history:", storageError);
      }
    }

    const returnPath =
      returnNavigationRef.current?.slug === slug
        ? returnNavigationRef.current.returnPath
        : null;
    const currentUrl = window.location.href;

    if (historyEntryUrlRef.current !== currentUrl) {
      // Keep native Back inside the songbook, including when a song opens directly.
      window.history.pushState(window.history.state, "", currentUrl);
      historyEntryUrlRef.current = currentUrl;
    }

    let handledBack = false;
    const handlePopState = () => {
      if (handledBack) return;
      handledBack = true;

      if (returnPath) {
        window.history.back();
      } else {
        router.replace("/carol");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router, slug]);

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
        <p role={error ? "alert" : undefined} className="text-muted-foreground">
          {error ?? "That song could not be found."}
        </p>
        <Link className="mt-4 inline-block text-primary underline" href="/carol">
          Return to the songbook
        </Link>
      </main>
    );
  }

  const songNumber = songs.findIndex((item) => item.slug === song.slug) + 1;

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 pb-24">
      <AnimatePresence mode="wait" initial={false}>
        <motion.article
          key={song.slug}
          layout="position"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
        >
          <h1
            onDoubleClick={() => window.dispatchEvent(new Event("carol-toggle-christmas"))}
            title="Double-tap to toggle Christmas effects"
            lang="ml"
            className="mb-5 flex touch-manipulation flex-col items-center gap-2 text-center font-malayalam text-2xl font-semibold leading-tight text-foreground sm:mb-8 sm:text-4xl"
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
                  duration: reduceMotion ? 0 : 0.16,
                  delay: reduceMotion ? 0 : Math.min(index * 0.025, 0.1),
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
    </main>
  );
}
