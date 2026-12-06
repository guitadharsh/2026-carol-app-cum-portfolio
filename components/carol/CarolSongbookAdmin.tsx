"use client";

import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, LoaderCircle, LogOut } from "lucide-react";
import CarolSongbookEditor from "@/components/carol/CarolSongbookEditor";

interface CarolSongbookAdminProps {
  adminView: boolean;
}

export default function CarolSongbookAdmin({
  adminView,
}: CarolSongbookAdminProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!adminView) return;
    let active = true;

    void fetch("/api/carol/leader-auth", { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as {
          isLeader?: unknown;
          error?: string;
        };
        if (!response.ok || typeof payload.isLeader !== "boolean") {
          throw new Error(payload.error ?? "Unable to check admin access.");
        }
        if (active) setAuthenticated(payload.isLeader);
      })
      .catch((authError: unknown) => {
        if (active) {
          setError(
            authError instanceof Error
              ? authError.message
              : "Unable to check admin access.",
          );
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [adminView]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pin || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/carol/leader-auth", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Admin sign-in failed.");
      }
      setAuthenticated(true);
      setPin("");
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Admin sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/carol/leader-auth", {
        method: "DELETE",
        cache: "no-store",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to sign out.");
      }
      setAuthenticated(false);
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "Unable to sign out.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!adminView) return null;

  return (
    <div className="mt-3 flex min-h-10 items-center justify-end gap-2">
      {checking ? (
        <LoaderCircle
          className="h-4 w-4 animate-spin text-muted-foreground motion-reduce:animate-none"
          aria-label="Checking admin access"
        />
      ) : authenticated ? (
        <>
          <CarolSongbookEditor />
          <button
            type="button"
            aria-label="Sign out of songbook admin"
            title="Sign out"
            onClick={() => void signOut()}
            disabled={busy}
            className="grid size-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      ) : (
        <form
          onSubmit={(event) => void signIn(event)}
          className="flex items-center overflow-hidden rounded-full border border-input bg-card transition focus-within:ring-2 focus-within:ring-ring"
        >
          <label className="sr-only" htmlFor="carol-admin-pin">
            Admin PIN
          </label>
          <input
            id="carol-admin-pin"
            type="password"
            inputMode="text"
            autoComplete="current-password"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            placeholder="Admin PIN"
            className="w-28 min-w-0 bg-transparent px-3 py-2 text-sm outline-none sm:w-36"
          />
          <button
            type="submit"
            disabled={busy || pin.length < 8}
            className="inline-flex shrink-0 items-center gap-2 border-l border-border/70 bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {busy ? "Checking…" : "Admin"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="max-w-56 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
