"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";

interface SongEditSuggestion {
  id: string;
  song: CarolSong;
  createdAt: string;
}

function isSuggestionList(value: unknown): value is SongEditSuggestion[] {
  return (
    Array.isArray(value) &&
    value.every((item: unknown) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        return false;
      }
      const suggestion = item as Record<string, unknown>;
      return (
        typeof suggestion.id === "string" &&
        typeof suggestion.createdAt === "string" &&
        isCarolSong(suggestion.song)
      );
    })
  );
}

export default function CarolSongSuggestionReview() {
  const { songs, refresh: refreshSongbook } = useCarolSongbook();
  const [suggestions, setSuggestions] = useState<SongEditSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/carol/song-suggestions", {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        suggestions?: unknown;
        error?: string;
      };
      if (!response.ok || !isSuggestionList(payload.suggestions)) {
        throw new Error(payload.error ?? "Unable to load song suggestions.");
      }
      setSuggestions(payload.suggestions);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load song suggestions.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  const review = async (id: string, action: "approve" | "reject") => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/carol/song-suggestions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to review this suggestion.");
      }
      setSuggestions((current) =>
        current.filter((suggestion) => suggestion.id !== id),
      );
      if (action === "approve") {
        try {
          await refreshSongbook();
        } catch (syncError) {
          console.warn("The approved Carol song could not be refreshed:", syncError);
        }
      }
      setNotice(
        action === "approve"
          ? "Suggestion approved and published."
          : "Suggestion dismissed.",
      );
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : "Unable to review this suggestion.",
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div role="status" className="grid min-h-32 place-items-center">
        <LoaderCircle
          className="h-6 w-6 animate-spin text-primary"
          aria-hidden="true"
        />
        <span className="sr-only">Loading song suggestions</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-primary">
          {notice}
        </p>
      )}
      {suggestions.length === 0 && !error ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No pending song suggestions.
        </p>
      ) : (
        suggestions.map((suggestion) => {
          const currentSong = songs.find(
            (song) => song.slug === suggestion.song.slug,
          );
          const busy = busyId === suggestion.id;

          return (
            <article
              key={suggestion.id}
              className="rounded-2xl border border-border bg-card/60 p-4"
            >
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {currentSong ? (
                      <>
                        Correction for{" "}
                        <span lang="ml" className="font-malayalam">
                          {currentSong.title}
                        </span>
                      </>
                    ) : (
                      `Song ${suggestion.song.slug}`
                    )}
                  </p>
                  <h3
                    lang="ml"
                    className="mt-1 font-malayalam text-lg font-semibold"
                  >
                    {suggestion.song.title}
                  </h3>
                </div>
                <time
                  dateTime={suggestion.createdAt}
                  className="text-[11px] text-muted-foreground"
                >
                  {new Date(suggestion.createdAt).toLocaleDateString()}
                </time>
              </div>
              <div className="max-h-48 space-y-3 overflow-y-auto rounded-xl border border-border/70 bg-background/70 p-3">
                {suggestion.song.parts.map((part, index) => (
                  <div key={`${suggestion.id}-${index}`}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {part.type === "chorus" ? "Chorus" : `Stanza ${index + 1}`}
                    </p>
                    <pre
                      lang="ml"
                      className="whitespace-pre-wrap font-malayalam text-sm leading-relaxed"
                    >
                      {Array.isArray(part.text) ? part.text.join("\n") : part.text}
                    </pre>
                  </div>
                ))}
              </div>
              {currentSong && (
                <details className="mt-3 rounded-xl border border-border/70 bg-background/50 px-3 py-2">
                  <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                    Compare current lyrics
                  </summary>
                  <div className="mt-2 max-h-40 space-y-3 overflow-y-auto">
                    {currentSong.parts.map((part, index) => (
                      <pre
                        key={`${currentSong.slug}-current-${index}`}
                        lang="ml"
                        className="whitespace-pre-wrap font-malayalam text-xs leading-relaxed text-muted-foreground"
                      >
                        {Array.isArray(part.text) ? part.text.join("\n") : part.text}
                      </pre>
                    ))}
                  </div>
                </details>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void review(suggestion.id, "reject")}
                  disabled={Boolean(busyId)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-secondary disabled:opacity-60"
                >
                  {busy ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => void review(suggestion.id, "approve")}
                  disabled={Boolean(busyId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {busy ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Approve
                </button>
              </div>
            </article>
          );
        })
      )}
      <button
        type="button"
        onClick={() => void loadSuggestions()}
        className="w-full rounded-xl border border-border px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-secondary"
      >
        Refresh suggestions
      </button>
    </div>
  );
}
