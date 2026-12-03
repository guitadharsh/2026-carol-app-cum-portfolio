"use client";

import { FormEvent, useState } from "react";
import { Check, KeyRound, LogOut, Radio, Wifi, WifiOff } from "lucide-react";
import type { CarolSession } from "@/lib/carol/types";
import type { CarolConnectionState } from "@/hooks/useCarolSession";
import { songs } from "@/lib/songs";

interface CarolLeaderControlsProps {
  adminView: boolean;
  following: boolean;
  session: CarolSession | null;
  connection: CarolConnectionState;
  error: string | null;
  onRefresh: () => Promise<void>;
  onStopBroadcast: () => Promise<void>;
  onForceFollow: () => Promise<void>;
}

export default function CarolLeaderControls({
  adminView,
  following,
  session,
  connection,
  error,
  onRefresh,
  onStopBroadcast,
  onForceFollow,
}: CarolLeaderControlsProps) {
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forcing, setForcing] = useState(false);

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

  const connected = connection === "connected";
  const activeSong = songs.find((song) => song.slug === session?.activeSongId);
  const isLeaderView = adminView && session?.isLeader;

  return (
    <section className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {connected ? (
            <Wifi className="h-4 w-4 text-primary" aria-hidden="true" />
          ) : (
            <WifiOff className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold text-foreground">
              {isLeaderView
                ? "Leader mode"
                : following
                  ? "Following Sachu’s song selection"
                  : "Browsing songs"}
            </p>
            <p className="text-xs text-muted-foreground">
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
          <div className="flex items-center gap-2">
            {session.activeSongId && (
              <button
                type="button"
                onClick={forceLive}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/10 disabled:opacity-60"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                {forcing ? "Updating…" : "Force live"}
              </button>
            )}
            <button
              type="button"
              onClick={signOut}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              End leader mode
            </button>
          </div>
        ) : adminView ? (
          <form onSubmit={signIn} className="flex items-center gap-2">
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
              placeholder="Leader PIN"
              className="w-32 rounded-full border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="submit"
              disabled={busy || !pin}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {busy ? "Checking…" : "Leader"}
            </button>
          </form>
        ) : null}
      </div>

      {session?.activeSongId && (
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
    </section>
  );
}
