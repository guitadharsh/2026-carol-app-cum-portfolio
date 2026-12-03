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

const reactionPresentation: Record<
  CarolReactionType,
  { emoji: string; label: string }
> = {
  love: { emoji: "❤️", label: "Love" },
  smile: { emoji: "😊", label: "Smile" },
  laugh: { emoji: "😂", label: "Laugh" },
  repeat: { emoji: "🔁", label: "Sing it once more!" },
};

interface FloatingReaction {
  event: CarolReactionEvent;
  horizontalOffset: number;
}

interface ReactionResponse {
  event?: CarolReactionEvent;
  error?: string;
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
  const [hasReacted, setHasReacted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    FloatingReaction[]
  >([]);
  const [announcement, setAnnouncement] = useState("");
  const pendingRef = useRef(false);
  const reactedRef = useRef(false);
  const seenEventIds = useRef(new Set<string>());
  const reduceMotion = useReducedMotion();

  const markReacted = () => {
    reactedRef.current = true;
    setHasReacted(true);
    try {
      localStorage.setItem(`${reactionStoragePrefix}${songId}`, "true");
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
          horizontalOffset: Math.round((Math.random() - 0.5) * 180),
        },
      ]);

      if (event.reaction === "repeat") {
        setAnnouncement("The leader asked everyone to sing the song once more.");
      }
    },
    [songId],
  );

  useEffect(() => {
    if (isLeader) {
      reactedRef.current = false;
      setHasReacted(false);
      return;
    }

    try {
      const alreadyReacted =
        localStorage.getItem(`${reactionStoragePrefix}${songId}`) === "true";
      reactedRef.current = alreadyReacted;
      setHasReacted(alreadyReacted);
      setError(null);
    } catch (storageError) {
      console.warn("Unable to read Carol reaction preference:", storageError);
      setError("Reactions need browser storage to limit each song to one.");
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
    if (pendingRef.current || (!isLeader && reactedRef.current)) return;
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
        if (!isLeader && response.status === 409) {
          markReacted();
        }
        throw new Error(payload.error ?? "Unable to send this reaction.");
      }

      addFloatingReaction(payload.event);
      if (!isLeader) {
        markReacted();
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
    "flex min-w-14 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-sm font-medium text-foreground transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45";
  const viewerDisabled = pending || hasReacted;

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map(({ event, horizontalOffset }) => {
            const presentation = reactionPresentation[event.reaction];
            const isRepeat = event.reaction === "repeat";

            return (
              <motion.div
                key={event.id}
                aria-hidden="true"
                initial={{ x: -50, y: 0, opacity: 0, scale: 0.65 }}
                animate={{
                  x: horizontalOffset,
                  y: reduceMotion ? -20 : "-48vh",
                  opacity: [0, 1, 1, 0],
                  scale: reduceMotion ? 1 : 1.35,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: reduceMotion ? 0.9 : 2.2,
                  ease: "easeOut",
                }}
                onAnimationComplete={() => {
                  setFloatingReactions((current) =>
                    current.filter((item) => item.event.id !== event.id),
                  );
                }}
                style={{
                  left: "50%",
                  bottom: "calc(env(safe-area-inset-bottom) + 5rem)",
                }}
                className="absolute flex -translate-x-1/2 items-center gap-2 whitespace-nowrap drop-shadow-lg"
              >
                <span className={isRepeat ? "text-4xl" : "text-5xl"}>
                  {presentation.emoji}
                </span>
                {isRepeat && (
                  <span className="rounded-full border border-rose-300/50 bg-background/95 px-4 py-2 text-sm font-semibold text-foreground shadow-lg">
                    {presentation.label}
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <div
        aria-live="polite"
        className="sr-only"
        role="status"
      >
        {announcement}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-3">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-border/80 bg-card/95 p-1.5 shadow-xl backdrop-blur-md">
          <button
            type="button"
            aria-label="Send a love reaction"
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("love")}
            className={buttonClass}
          >
            <span className="text-xl" aria-hidden="true">
              ❤️
            </span>
            <span className="text-[11px]">Love</span>
          </button>
          <button
            type="button"
            aria-label="Send a smile reaction"
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("smile")}
            className={buttonClass}
          >
            <span className="text-xl" aria-hidden="true">
              😊
            </span>
            <span className="text-[11px]">Smile</span>
          </button>
          <button
            type="button"
            aria-label="Send a laughing reaction"
            disabled={!isLeader && viewerDisabled}
            onClick={() => void sendReaction("laugh")}
            className={buttonClass}
          >
            <span className="text-xl" aria-hidden="true">
              😂
            </span>
            <span className="text-[11px]">Laugh</span>
          </button>
          {isLeader && (
            <button
              type="button"
              aria-label="Ask everyone to sing the song once more"
              disabled={pending}
              onClick={() => void sendReaction("repeat")}
              className={buttonClass}
            >
              <span className="text-xl" aria-hidden="true">
                🔁
              </span>
              <span className="text-[11px]">Repeat</span>
            </button>
          )}
          {!isLeader && hasReacted && (
            <span className="px-2 text-[10px] text-muted-foreground">
              Sent
            </span>
          )}
        </div>
      </div>
      {error && (
        <p
          role="status"
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-card px-4 py-2 text-center text-xs text-destructive shadow-lg"
        >
          {error}
        </p>
      )}
    </>
  );
}
