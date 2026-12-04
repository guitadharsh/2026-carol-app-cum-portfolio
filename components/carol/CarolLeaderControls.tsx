"use client";

import { FormEvent, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  KeyRound,
  LoaderCircle,
  LogOut,
  Radio,
  Square,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { CarolSession } from "@/lib/carol/types";
import type { CarolConnectionState } from "@/hooks/useCarolSession";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";

interface CarolLeaderControlsProps {
  adminView: boolean;
  following: boolean;
  session: CarolSession | null;
  connection: CarolConnectionState;
  error: string | null;
  onRefresh: () => Promise<void>;
  onStopBroadcast: () => Promise<void>;
  onStopLive?: () => Promise<void>;
  onForceFollow: () => Promise<void>;
  showActiveSong?: boolean;
  integrated?: boolean;
}

export default function CarolLeaderControls({
  adminView,
  following,
  session,
  connection,
  error,
  onRefresh,
  onStopBroadcast,
  onStopLive,
  onForceFollow,
  showActiveSong = true,
  integrated = false,
}: CarolLeaderControlsProps) {
  const { songs } = useCarolSongbook();
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forcing, setForcing] = useState(false);
  const [stopping, setStopping] = useState(false);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setAuthError(null);

    try {
      const response = await fetch("/api/carol/leader-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Leader sign-in failed.");
      }

      setPin("");
      await onRefresh();
    } catch (loginError) {
      setAuthError(
        loginError instanceof Error
          ? loginError.message
          : "Leader sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setAuthError(null);

    try {
      await onStopBroadcast();
      const response = await fetch("/api/carol/leader-auth", {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to end leader mode.");
      }

      await onRefresh();
    } catch (logoutError) {
      setAuthError(
        logoutError instanceof Error
          ? logoutError.message
          : "Unable to end leader mode.",
      );
    } finally {
      setBusy(false);
    }
  };

  const forceLive = async () => {
    setBusy(true);
    setForcing(true);
    setAuthError(null);

    try {
      await onForceFollow();
    } catch (forceError) {
      setAuthError(
        forceError instanceof Error
          ? forceError.message
          : "Unable to update live followers.",
      );
    } finally {
      setForcing(false);
      setBusy(false);
    }
  };

  const stopLive = async () => {
    setBusy(true);
    setStopping(true);
    setAuthError(null);

    try {
      await (onStopLive ?? onStopBroadcast)();
    } catch (stopError) {
      setAuthError(
        stopError instanceof Error
          ? stopError.message
          : "Unable to stop the live stream.",
      );
    } finally {
      setStopping(false);
      setBusy(false);
    }
  };

  const connected = connection === "connected";
  const activeSong = songs.find((song) => song.slug === session?.activeSongId);
  const isLeaderView = adminView && session?.isLeader;

  return (
    <motion.section
      layout
      transition={{ layout: { duration: 0.22, ease: "easeOut" } }}
      className={
        integrated
          ? "min-w-0 flex-1 bg-transparent px-3 py-2"
          : isLeaderView
            ? "rounded-xl border border-border/70 bg-card/65 px-3 py-2"
            : "rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur-sm"
      }
    >
      <motion.div
        layout
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2">
          {connected ? (
            <Wifi
              className={isLeaderView ? "h-3.5 w-3.5 text-primary" : "h-4 w-4 text-primary"}
              aria-hidden="true"
            />
          ) : (
            <WifiOff
              className={isLeaderView ? "h-3.5 w-3.5 text-muted-foreground" : "h-4 w-4 text-muted-foreground"}
              aria-hidden="true"
            />
          )}
          <div>
            <p className={isLeaderView ? "text-xs font-semibold text-foreground" : "text-sm font-semibold text-foreground"}>
              {isLeaderView
                ? "Leader mode"
                : following
                  ? "Following Sachu’s song selection"
                  : "Browsing songs"}
            </p>
            <p className={isLeaderView ? "text-[10px] leading-3 text-muted-foreground" : "text-xs text-muted-foreground"}>
              {connected
                ? "Live connection"
                : connection === "connecting"
                  ? "Connecting…"
                  : connection === "reconnecting"
                    ? "Reconnecting; checking for updates…"
                    : "Live sync unavailable"}
            </p>
          </div>
        </div>

        {isLeaderView ? (
          <motion.div layout className="flex shrink-0 items-center gap-1.5">
            <AnimatePresence initial={false}>
              {session.activeSongId && (
                <motion.button
                  key="force-live"
                  type="button"
                  aria-label="Force live"
                  title="Force live"
                  onClick={forceLive}
                  disabled={busy}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.18 }}
                  className="grid size-8 place-items-center rounded-lg border border-primary/20 bg-primary/5 text-primary transition hover:bg-primary/10 disabled:opacity-60"
                >
                  {forcing ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Radio className="h-4 w-4" aria-hidden="true" />
                  )}
                </motion.button>
              )}
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {session.activeSongId && (
                <motion.button
                  key="stop-live"
                  type="button"
                  aria-label="Stop live stream"
                  title="Stop live stream"
                  onClick={stopLive}
                  disabled={busy}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.18 }}
                  className="grid size-8 place-items-center rounded-lg border border-destructive/20 bg-destructive/5 text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
                >
                  {stopping ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </motion.button>
              )}
            </AnimatePresence>
            <motion.button
              layout
              type="button"
              aria-label="End leader mode"
              title="End leader mode"
              onClick={signOut}
              disabled={busy}
              className="grid size-8 place-items-center rounded-lg border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </motion.button>
          </motion.div>
        ) : adminView ? (
          <form
            onSubmit={signIn}
            className="flex items-center overflow-hidden rounded-full border border-input bg-background transition focus-within:ring-2 focus-within:ring-ring"
          >
            <label className="sr-only" htmlFor="carol-leader-pin">
              Leader PIN
            </label>
            <input
              id="carol-leader-pin"
              type="password"
              inputMode="text"
              autoComplete="current-password"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder="PIN"
              className="w-32 min-w-0 bg-transparent px-3 py-2 text-sm outline-none sm:w-36"
            />
            <button
              type="submit"
              disabled={busy || !pin}
              className="inline-flex shrink-0 items-center gap-2 border-l border-border/70 bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {busy ? "Checking…" : "Leader"}
            </button>
          </form>
        ) : null}
      </motion.div>

      {session?.activeSongId && (!isLeaderView || showActiveSong) && (
        <p className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          {isLeaderView ? (
            <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : (
            <Radio className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          )}
          Shared song:{" "}
          <span lang="ml" className="font-malayalam font-medium text-foreground">
            {activeSong?.title ?? session.activeSongId}
          </span>
        </p>
      )}

      {(error || (adminView && authError)) && (
        <p role="status" className="mt-3 text-sm text-destructive">
          {(adminView && authError) || error}
        </p>
      )}
    </motion.section>
  );
}
