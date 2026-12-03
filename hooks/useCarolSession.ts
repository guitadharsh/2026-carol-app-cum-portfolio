"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import {
  clearCarolForceFollowMode,
  enableCarolForceFollowMode,
  isCarolForceFollowEnabled,
} from "@/lib/carol/follow-mode";
import { getCarolSupabaseClient } from "@/lib/carol/supabase-browser";
import {
  isCarolSessionRow,
  toCarolSession,
  type CarolSession,
} from "@/lib/carol/types";

export type CarolConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "unavailable";

interface SessionResponse {
  session?: CarolSession;
  error?: string;
}

export function useCarolSession() {
  const [session, setSession] = useState<CarolSession | null>(null);
  const [connection, setConnection] =
    useState<CarolConnectionState>("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forceFollowEnabled, setForceFollowEnabled] = useState(false);
  const sessionRef = useRef<CarolSession | null>(null);

  const applySession = useCallback((nextSession: CarolSession) => {
    if (nextSession.sessionKey !== CAROL_SESSION_KEY) return;

    const current = sessionRef.current;
    if (current && nextSession.version < current.version) return;
    if (
      current &&
      nextSession.version === current.version &&
      current.activeSongId !== nextSession.activeSongId
    ) {
      return;
    }

    if (!nextSession.activeSongId) {
      setForceFollowEnabled(false);
    } else if (nextSession.updatedBy === "leader_force_follow") {
      enableCarolForceFollowMode();
      setForceFollowEnabled(true);
    } else if (isCarolForceFollowEnabled()) {
      setForceFollowEnabled(true);
    }

    if (current && nextSession.version === current.version) {
      const updated = { ...current, isLeader: nextSession.isLeader };
      sessionRef.current = updated;
      setSession(updated);
      return;
    }

    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/carol/session?sessionKey=${encodeURIComponent(CAROL_SESSION_KEY)}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as SessionResponse;

      if (!response.ok || !payload.session) {
        throw new Error(payload.error ?? "Unable to load the Carol session.");
      }

      applySession(payload.session);
      setError(null);
    } catch (refreshError) {
      const message =
        refreshError instanceof Error
          ? refreshError.message
          : "Unable to connect to the Carol session.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  const updateSharedSong = useCallback(
    async (songId: string | null) => {
      if (!sessionRef.current?.isLeader) {
        throw new Error("Leader authorization is required to change the shared song.");
      }

      const response = await fetch("/api/carol/select-song", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionKey: CAROL_SESSION_KEY, songId }),
      });
      const payload = (await response.json()) as SessionResponse;

      if (!response.ok || !payload.session) {
        if (response.status === 401) await refresh();
        throw new Error(payload.error ?? "Unable to update the shared song.");
      }

      applySession(payload.session);
      setError(null);
    },
    [applySession, refresh],
  );

  const selectSong = useCallback(
    (songId: string) => updateSharedSong(songId),
    [updateSharedSong],
  );
  const stopBroadcast = useCallback(
    () => updateSharedSong(null),
    [updateSharedSong],
  );
  const forceFollow = useCallback(async () => {
    if (!sessionRef.current?.isLeader) {
      throw new Error("Leader authorization is required to force live followers.");
    }

    const response = await fetch("/api/carol/force-follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionKey: CAROL_SESSION_KEY }),
    });
    const payload = (await response.json()) as SessionResponse;

    if (!response.ok || !payload.session) {
      if (response.status === 401) await refresh();
      throw new Error(payload.error ?? "Unable to update live followers.");
    }

    applySession(payload.session);
    setError(null);
  }, [applySession, refresh]);

  useEffect(() => {
    if (session && !session.activeSongId) {
      clearCarolForceFollowMode();
    }
  }, [session]);

  useEffect(() => {
    const supabase = getCarolSupabaseClient();
    let channel: RealtimeChannel | null = null;
    let disposed = false;

    if (!supabase) {
      setConnection("unavailable");
      void refresh();
      return () => {
        disposed = true;
      };
    }

    const refetchOnVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    channel = supabase
      .channel(`carol:${CAROL_SESSION_KEY}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "carol_sessions",
          filter: `session_key=eq.${CAROL_SESSION_KEY}`,
        },
        (payload) => {
          if (
            payload.eventType === "DELETE" ||
            !isCarolSessionRow(payload.new)
          ) {
            return;
          }
          applySession(
            toCarolSession(
              payload.new,
              sessionRef.current?.isLeader ?? false,
            ),
          );
        },
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") {
          setConnection("connected");
          void refresh();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnection("reconnecting");
        } else if (status === "CLOSED") {
          setConnection("reconnecting");
        }
      });

    document.addEventListener("visibilitychange", refetchOnVisible);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", refetchOnVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [applySession, refresh]);

  return {
    session,
    connection,
    loading,
    error,
    forceFollowEnabled,
    refresh,
    selectSong,
    stopBroadcast,
    forceFollow,
  };
}
