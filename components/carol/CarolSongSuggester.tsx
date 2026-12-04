"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import {
  CAROL_SESSION_KEY,
  CAROL_SUGGESTION_HISTORY_SIZE,
} from "@/lib/carol/constants";
import { suggestCarolSong } from "@/lib/carol/song-recommendation.mjs";
import type { CarolSong } from "@/lib/carol/songbook-types";

interface CarolSongSuggesterProps {
  activeSongId: string | null;
  isLeader: boolean;
  isOpen: boolean;
  onOpenSong: (songId: string) => Promise<void>;
}

const storageKey = `carol-suggestion-history:${CAROL_SESSION_KEY}`;
const spinDurationMs = 2200;

function readHistory(availableSongs: readonly CarolSong[]): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (
      Array.isArray(parsed) &&
      parsed.every(
        (songId) =>
          typeof songId === "string" &&
          availableSongs.some((song) => song.slug === songId),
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
  isOpen,
  onOpenSong,
}: CarolSongSuggesterProps) {
  const { songs, loading: songsLoading } = useCarolSongbook();
  const [recentSongIds, setRecentSongIds] = useState<string[]>([]);
  const [suggestionId, setSuggestionId] = useState<string | null>(null);
  const [rollingSongId, setRollingSongId] = useState(songs[0]?.slug ?? "");
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [opening, setOpening] = useState(false);
  const activeSongRef = useRef(activeSongId);
  const thinkingRef = useRef(false);
  const suggestRef = useRef<() => void>(() => {});
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    activeSongRef.current = activeSongId;
    if (suggestionId === activeSongId) setSuggestionId(null);
  }, [activeSongId, suggestionId]);

  useEffect(() => {
    if (songsLoading) return;
    setRecentSongIds(readHistory(songs));
  }, [songs, songsLoading]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const suggest = useCallback(() => {
    if (thinkingRef.current) return;
    thinkingRef.current = true;
    setThinking(true);
    setMessage(null);
    setSuggestionId(null);

    const suggestion = suggestCarolSong(
      songs,
      activeSongRef.current,
      recentSongIds,
    );

    if (!suggestion) {
      setMessage("There are no other songs to suggest right now.");
      thinkingRef.current = false;
      setThinking(false);
      return;
    }

    const finishSpin = () => {
      setRollingSongId(suggestion.slug);
      setSuggestionId(suggestion.slug);
      timerRef.current = null;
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
    };

    if (reduceMotion) {
      finishSpin();
      return;
    }

    const rollableSongs = songs.filter(
      (song) => song.slug !== activeSongRef.current,
    );
    let lastRollingSongId: string | null = null;
    const startedAt = Date.now();
    const roll = () => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= spinDurationMs) {
        finishSpin();
        return;
      }

      const choices = rollableSongs.filter(
        (song) => song.slug !== lastRollingSongId,
      );
      const nextSong =
        choices[Math.floor(Math.random() * choices.length)] ?? suggestion;
      lastRollingSongId = nextSong.slug;
      setRollingSongId(nextSong.slug);

      const progress = elapsed / spinDurationMs;
      const delay = 70 + Math.round(300 * progress * progress);
      timerRef.current = setTimeout(
        roll,
        Math.min(delay, spinDurationMs - elapsed),
      );
    };

    roll();
  }, [recentSongIds, reduceMotion, songs]);

  useEffect(() => {
    suggestRef.current = suggest;
  }, [suggest]);

  useEffect(() => {
    if (!isOpen || songsLoading) return;

    suggestRef.current();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      thinkingRef.current = false;
    };
  }, [isOpen, songsLoading]);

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
  const displayedSong = songs.find((song) =>
    thinking ? song.slug === rollingSongId : song.slug === suggestionId,
  );

  return (
    <section
      onClick={(event) => {
        if (!suggestion || thinking || opening) return;
        if (event.target instanceof Element && event.target.closest("button")) {
          return;
        }
        suggest();
      }}
      className={`flex min-h-full flex-col items-center justify-center gap-3 py-1 ${
        suggestion && !opening ? "cursor-pointer" : ""
      }`}
    >
      <div className="relative grid size-44 shrink-0 place-items-center rounded-full border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-secondary/70 shadow-inner">
        {suggestion && (
          <button
            type="button"
            onClick={suggest}
            disabled={thinking || opening}
            aria-label="Spin the wheel again"
            className="absolute inset-0 z-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-wait"
          />
        )}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 z-10 rounded-full border-2 border-transparent border-r-primary/35 border-t-primary/80"
          animate={{ rotate: thinking && !reduceMotion ? 360 : 0 }}
          transition={
            thinking && !reduceMotion
              ? { duration: 1.1, ease: "linear", repeat: Infinity }
              : { duration: reduceMotion ? 0 : 0.4, ease: "easeOut" }
          }
        />
        <div className="pointer-events-none absolute inset-3 z-10 rounded-full border border-dashed border-primary/20" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1 z-20 size-2.5 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_12px] shadow-primary/50"
        />
        <button
          type="button"
          onClick={suggestion ? openSong : suggest}
          disabled={thinking || opening}
          aria-label={
            thinking
              ? "Choosing a song"
              : suggestion
                ? `Open ${suggestion.title}`
                : "Tap to choose a song"
          }
          className="relative z-30 grid size-32 place-items-center rounded-full border border-border/70 bg-background/90 px-3 text-center shadow-lg backdrop-blur-sm transition hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:hover:border-border/70"
        >
          <div className="flex flex-col items-center gap-1">
            {!suggestion && (
              <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-primary">
                {thinking ? "" : "പാട്ട് നറുക്കെടുപ്പ്"}
              </p>
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={displayedSong?.slug ?? "ready"}
                initial={reduceMotion ? false : { opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -7 }}
                transition={{ duration: reduceMotion ? 0 : 0.12 }}
                lang="ml"
                className="line-clamp-3 font-malayalam text-sm font-semibold leading-snug text-foreground"
              >
                {displayedSong?.title ?? "പാട്ട് തിരഞ്ഞെടുക്കാൻ തയ്യാറാണോ?"}
              </motion.p>
            </AnimatePresence>
          </div>
        </button>
      </div>

      {suggestion ? (
        <p className="text-center text-xs text-muted-foreground">
          {opening
            ? "Opening song…"
            : isLeader
              ? "Tap the title to broadcast · tap outside the circle to spin again"
              : "Tap the title to open · tap outside the circle to spin again"}
        </p>
      ) : (
        <p
          role={thinking ? "status" : undefined}
          aria-live={thinking ? "polite" : undefined}
          className="text-center text-xs text-muted-foreground"
        >
          {thinking ? "Choosing a song…" : "Tap the centre of the circle to pick a song"}
        </p>
      )}

      {storageWarning && (
        <p className="text-center text-xs text-muted-foreground">
          Suggestions work for this visit, but recent picks could not be saved in this browser.
        </p>
      )}
      {message && suggestion && (
        <p role="status" className="text-center text-sm text-destructive">
          {message}
        </p>
      )}
      {message && !suggestion && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </section>
  );
}
