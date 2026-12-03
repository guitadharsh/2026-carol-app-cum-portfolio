"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, LoaderCircle, Music2, RefreshCw, Sparkles } from "lucide-react";
import { songs } from "@/lib/songs";
import {
  CAROL_SESSION_KEY,
  CAROL_SUGGESTION_HISTORY_SIZE,
} from "@/lib/carol/constants";
import { suggestCarolSong } from "@/lib/carol/song-recommendation.mjs";

interface CarolSongSuggesterProps {
  activeSongId: string | null;
  isLeader: boolean;
  onOpenSong: (songId: string) => Promise<void>;
}

const storageKey = `carol-suggestion-history:${CAROL_SESSION_KEY}`;

function readHistory(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (
      Array.isArray(parsed) &&
      parsed.every(
        (songId) =>
          typeof songId === "string" &&
          songs.some((song) => song.slug === songId),
      )
    ) {
      return parsed.slice(0, CAROL_SUGGESTION_HISTORY_SIZE);
    }
    localStorage.removeItem(storageKey);
  } catch (error) {
    console.warn("Carol suggestion history is unavailable:", error);
    try {
      localStorage.removeItem(storageKey);
    } catch (storageError) {
      console.warn("Unable to clear invalid Carol suggestion history:", storageError);
    }
  }
  return [];
}

export default function CarolSongSuggester({
  activeSongId,
  isLeader,
  onOpenSong,
}: CarolSongSuggesterProps) {
  const [recentSongIds, setRecentSongIds] = useState<string[]>([]);
  const [suggestionId, setSuggestionId] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [opening, setOpening] = useState(false);
  const activeSongRef = useRef(activeSongId);
  const thinkingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    activeSongRef.current = activeSongId;
    if (suggestionId === activeSongId) setSuggestionId(null);
  }, [activeSongId, suggestionId]);

  useEffect(() => {
    setRecentSongIds(readHistory());
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const suggest = () => {
    if (thinkingRef.current) return;
    thinkingRef.current = true;
    setThinking(true);
    setMessage(null);

    timerRef.current = setTimeout(() => {
      const suggestion = suggestCarolSong(
        songs,
        activeSongRef.current,
        recentSongIds,
      );

      if (!suggestion) {
        setSuggestionId(null);
        setMessage("There are no other songs to suggest right now.");
        thinkingRef.current = false;
        setThinking(false);
        return;
      }

      setSuggestionId(suggestion.slug);
      const nextHistory = [
        suggestion.slug,
        ...recentSongIds.filter((songId) => songId !== suggestion.slug),
      ].slice(0, CAROL_SUGGESTION_HISTORY_SIZE);
      setRecentSongIds(nextHistory);

      try {
        localStorage.setItem(storageKey, JSON.stringify(nextHistory));
        setStorageWarning(false);
      } catch (error) {
        console.warn("Unable to save Carol suggestion history:", error);
        setStorageWarning(true);
      }

      thinkingRef.current = false;
      setThinking(false);
    }, reduceMotion ? 0 : 350);
  };

  const openSong = async () => {
    if (!suggestionId || opening) return;
    setOpening(true);
    setMessage(null);
    try {
      await onOpenSong(suggestionId);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to open this song.",
      );
    } finally {
      setOpening(false);
    }
  };

  const suggestion = songs.find((song) => song.slug === suggestionId);

  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Song picker
          </p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-foreground">
            What shall we sing next?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A fresh pick from the Carol songbook.
          </p>
        </div>
        <div className="hidden rounded-2xl bg-primary/10 p-3 text-primary sm:block">
          <Music2 className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {thinking ? (
          <motion.div
            key="thinking"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            className="mt-5 flex min-h-20 items-center gap-3 rounded-2xl border border-border bg-card/80 px-4 text-sm text-muted-foreground"
            role="status"
          >
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            Finding a song for you…
          </motion.div>
        ) : suggestion ? (
          <motion.div
            key={suggestion.slug}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="mt-5 rounded-2xl border border-border bg-card/90 p-4 sm:p-5"
          >
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Suggested song
            </p>
            <h3 lang="ml" className="mt-2 font-malayalam text-xl font-medium text-foreground">
              {suggestion.title}
            </h3>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openSong}
                disabled={opening}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {opening
                  ? "Opening…"
                  : isLeader
                    ? "Broadcast & open"
                    : "Preview locally"}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={suggest}
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-foreground transition hover:bg-secondary"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Suggest another
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-5 flex min-h-20 items-center rounded-2xl border border-border bg-card/70 px-4 text-sm text-muted-foreground"
          >
            {message ?? "Ready when you are."}
          </motion.div>
        )}
      </AnimatePresence>

      {(!suggestion || thinking) && (
        <button
          type="button"
          onClick={suggest}
          disabled={thinking}
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/80 px-4 py-2 text-sm font-medium text-primary transition hover:bg-primary hover:text-primary-foreground disabled:cursor-wait disabled:opacity-70"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {thinking ? "Thinking…" : "Suggest a song"}
        </button>
      )}

      {storageWarning && (
        <p className="mt-3 text-xs text-muted-foreground">
          Suggestions work for this visit, but recent picks could not be saved in this browser.
        </p>
      )}
      {message && suggestion && (
        <p role="status" className="mt-3 text-sm text-destructive">
          {message}
        </p>
      )}
    </section>
  );
}
