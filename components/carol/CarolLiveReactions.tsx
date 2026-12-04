"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import {
  isCarolReactionEvent,
  isCarolVisitorId,
  type CarolReactionEvent,
  type CarolReactionType,
} from "@/lib/carol/reactions";
import { getCarolSupabaseClient } from "@/lib/carol/supabase-browser";

const visitorIdStorageKey = `carol-reaction-visitor:${CAROL_SESSION_KEY}`;
const reactionStoragePrefix = `carol-reacted:${CAROL_SESSION_KEY}:`;
const maxReactionsPerSong = 5;

const reactionEmojis: Record<CarolReactionType, string> = {
  love: "❤️",
  smile: "😊",
  laugh: "😂",
  angry: "😠",
  cry: "😢",
  repeat: "🔁",
};

interface FloatingReaction {
  event: CarolReactionEvent;
  horizontalPosition: number;
  waveDirection: number;
}

interface ReactionResponse {
  event?: CarolReactionEvent;
  error?: string;
  code?: string;
}

function getSavedReactionCount(songId: string): number {
  const savedCount = localStorage.getItem(`${reactionStoragePrefix}${songId}`);
  if (savedCount === "true") return 1;

  const count = Number(savedCount);
  return Number.isInteger(count)
    ? Math.max(0, Math.min(maxReactionsPerSong, count))
    : 0;
}

function getOrCreateVisitorId(): string {
  const storedId = localStorage.getItem(visitorIdStorageKey);
  if (isCarolVisitorId(storedId)) return storedId;

  const visitorId = crypto.randomUUID();
  localStorage.setItem(visitorIdStorageKey, visitorId);
  return visitorId;
}

export default function CarolLiveReactions({
  songId,
  isLeader,
}: {
  songId: string;
  isLeader: boolean;
}) {
  const [reactionCount, setReactionCount] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    FloatingReaction[]
  >([]);
  const [announcement, setAnnouncement] = useState("");
  const pendingRef = useRef(false);
  const reactionCountRef = useRef(0);
  const seenEventIds = useRef(new Set<string>());
  const reduceMotion = useReducedMotion();

  const markReactionCount = (count: number) => {
    const savedCount = Math.max(0, Math.min(maxReactionsPerSong, count));
    reactionCountRef.current = savedCount;
    setReactionCount(savedCount);
    try {
      localStorage.setItem(
        `${reactionStoragePrefix}${songId}`,
        String(savedCount),
      );
    } catch (storageError) {
      console.warn("Unable to save Carol reaction preference:", storageError);
    }
  };

  const addFloatingReaction = useCallback(
    (event: CarolReactionEvent) => {
      if (
        event.session_key !== CAROL_SESSION_KEY ||
        event.song_id !== songId ||
        seenEventIds.current.has(event.id)
      ) {
        return;
      }

      seenEventIds.current.add(event.id);
      setFloatingReactions((current) => [
        ...current.slice(-5),
        {
          event,
          horizontalPosition: 43 + Math.random() * 14,
          waveDirection: Math.random() < 0.5 ? -1 : 1,
        },
      ]);

      if (event.reaction === "repeat") {
        setAnnouncement("The leader requested one more repeat line.");
      }
    },
    [songId],
  );

  useEffect(() => {
    if (isLeader) {
      reactionCountRef.current = 0;
      setReactionCount(0);
      return;
    }

    try {
      const savedCount = getSavedReactionCount(songId);
      reactionCountRef.current = savedCount;
      setReactionCount(savedCount);
      setError(null);
    } catch (storageError) {
      console.warn("Unable to read Carol reaction preference:", storageError);
      setError("Reactions need browser storage to enforce the five-per-song limit.");
    }
  }, [isLeader, songId]);

  useEffect(() => {
    const supabase = getCarolSupabaseClient();
    if (!supabase) return;

    let channel: RealtimeChannel | null = supabase
      .channel(`carol-reactions:${CAROL_SESSION_KEY}:${songId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "carol_reaction_events",
          filter: `session_key=eq.${CAROL_SESSION_KEY}`,
        },
        (payload) => {
          if (isCarolReactionEvent(payload.new)) {
            addFloatingReaction(payload.new);
          }
        },
      )
      .subscribe();

    return () => {
      if (channel) void supabase.removeChannel(channel);
      channel = null;
    };
  }, [addFloatingReaction, songId]);

  const sendReaction = async (reaction: CarolReactionType) => {
    if (
      pendingRef.current ||
      (!isLeader && reactionCountRef.current >= maxReactionsPerSong)
    ) {
      return;
    }
    if (reaction === "repeat" && !isLeader) return;

    pendingRef.current = true;
    setPending(true);
    setError(null);

    try {
      const visitorId = isLeader ? undefined : getOrCreateVisitorId();
      const response = await fetch("/api/carol/reaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionKey: CAROL_SESSION_KEY,
          songId,
          reaction,
          visitorId,
        }),
      });
      const payload = (await response.json()) as ReactionResponse;

      if (!response.ok || !payload.event || !isCarolReactionEvent(payload.event)) {
        if (
          !isLeader &&
          response.status === 409 &&
          payload.code === "reaction_limit"
        ) {
          markReactionCount(maxReactionsPerSong);
        }
        throw new Error(payload.error ?? "Unable to send this reaction.");
      }

      addFloatingReaction(payload.event);
      if (!isLeader) {
        markReactionCount(reactionCountRef.current + 1);
      }
    } catch (reactionError) {
      setError(
        reactionError instanceof Error
          ? reactionError.message
          : "Unable to send this reaction.",
      );
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const buttonClass =
    "grid size-11 place-items-center rounded-full text-xl transition hover:bg-foreground/5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45";
  const reachedReactionLimit = reactionCount >= maxReactionsPerSong;
  const viewerDisabled = pending || reachedReactionLimit;

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map(
            ({ event, horizontalPosition, waveDirection }) => (
              <motion.div
                key={event.id}
                aria-hidden="true"
                initial={{ x: 0, y: 0, opacity: 0, scale: 0.7 }}
                animate={{
                  x: reduceMotion
                    ? 0
                    : [
                        0,
                        `${waveDirection * 4}vw`,
                        `${waveDirection * -5}vw`,
                        `${waveDirection * 4}vw`,
                        0,
                      ],
                  y: reduceMotion
                    ? -10
                    : ["0vh", "-12vh", "-30vh", "-48vh", "-60vh"],
                  opacity: [0, 0.9, 1, 0.95, 0],
                  scale: reduceMotion ? 1 : [0.8, 1.35, 1.5, 1.25, 0.85],
                  rotate: reduceMotion
                    ? 0
                    : [
                        0,
                        7 * waveDirection,
                        -7 * waveDirection,
                        4 * waveDirection,
                        0,
                      ],
                }}
                exit={{ opacity: 0 }}
                transition={
                  reduceMotion
                    ? { duration: 0.8 }
                    : {
                        duration: 3.2,
                        ease: "easeInOut",
                        times: [0, 0.16, 0.42, 0.72, 1],
                      }
                }
                onAnimationComplete={() => {
                  setFloatingReactions((current) =>
                    current.filter((item) => item.event.id !== event.id),
                  );
                }}
                style={{
                  left: `${horizontalPosition}%`,
                  bottom: "calc(env(safe-area-inset-bottom) + 4rem)",
                }}
                className="absolute -translate-x-1/2 text-3xl drop-shadow-md sm:text-4xl"
              >
                {event.reaction === "repeat" ? (
                  <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-border/30 bg-background/60 px-3 py-2 text-sm font-semibold text-foreground shadow-md backdrop-blur-sm sm:text-base">
                    <span className="text-2xl sm:text-3xl">{reactionEmojis.repeat}</span>
                    <span>Repeat</span>
                  </span>
                ) : (
                  reactionEmojis[event.reaction]
                )}
              </motion.div>
            ),
          )}
        </AnimatePresence>
      </div>

      <div
        aria-live="polite"
        className="sr-only"
        role="status"
      >
        {announcement}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-3">
        <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-border/30 bg-background/25 p-1 backdrop-blur-sm shadow-md">
          <button
            type="button"
            aria-label={
              !isLeader && reachedReactionLimit
                ? "You have reached the five-reaction limit for this song"
                : "Send a love reaction"
            }
            title={!isLeader && reachedReactionLimit ? "Limit reached (5/5)" : "Love"}
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("love")}
            className={buttonClass}
          >
            ❤️
          </button>
          <button
            type="button"
            aria-label={
              !isLeader && reachedReactionLimit
                ? "You have reached the five-reaction limit for this song"
                : "Send a smile reaction"
            }
            title={!isLeader && reachedReactionLimit ? "Limit reached (5/5)" : "Smile"}
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("smile")}
            className={buttonClass}
          >
            😊
          </button>
          <button
            type="button"
            aria-label={
              !isLeader && reachedReactionLimit
                ? "You have reached the five-reaction limit for this song"
                : "Send a laughing reaction"
            }
            title={!isLeader && reachedReactionLimit ? "Limit reached (5/5)" : "Laugh"}
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("laugh")}
            className={buttonClass}
          >
            😂
          </button>
          <button
            type="button"
            aria-label={
              !isLeader && reachedReactionLimit
                ? "You have reached the five-reaction limit for this song"
                : "Send an angry reaction"
            }
            title={!isLeader && reachedReactionLimit ? "Limit reached (5/5)" : "Angry"}
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("angry")}
            className={buttonClass}
          >
            😠
          </button>
          <button
            type="button"
            aria-label={
              !isLeader && reachedReactionLimit
                ? "You have reached the five-reaction limit for this song"
                : "Send a crying reaction"
            }
            title={!isLeader && reachedReactionLimit ? "Limit reached (5/5)" : "Cry"}
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("cry")}
            className={buttonClass}
          >
            😢
          </button>
          {isLeader && (
            <button
              type="button"
              aria-label="Ask everyone to sing the song once more"
              title="Ask for one more repeat"
              disabled={pending}
              onClick={() => void sendReaction("repeat")}
              className={buttonClass}
            >
              🔁
            </button>
          )}
          {!isLeader && (
            <span
              aria-label={`${reactionCount} of ${maxReactionsPerSong} reactions sent`}
              className="min-w-9 pr-1 text-center text-[10px] font-medium tabular-nums text-muted-foreground"
            >
              {reactionCount}/{maxReactionsPerSong}
            </span>
          )}
        </div>
      </div>
      {error && (
        <p
          role="status"
          className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border border-border/30 bg-background/45 px-4 py-2 text-center text-xs text-destructive shadow-md backdrop-blur-sm"
        >
          {error}
        </p>
      )}
    </>
  );
}
