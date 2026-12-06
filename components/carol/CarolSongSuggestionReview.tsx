"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import { diffLines } from "@/lib/carol/song-diff.mjs";
import { isCarolSong, type CarolSong } from "@/lib/carol/songbook-types";

interface SongEditSuggestion {
  id: string;
  song: CarolSong;
  songSlug: string | null;
  createdAt: string;
  isNew: boolean;
}

interface CarolSongSuggestionReviewProps {
  onPendingCountChange?: (count: number) => void;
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
        typeof suggestion.isNew === "boolean" &&
        (typeof suggestion.songSlug === "string" ||
          suggestion.songSlug === null) &&
        (suggestion.isNew
          ? suggestion.songSlug === null
          : typeof suggestion.songSlug === "string") &&
        isCarolSong(suggestion.song)
      );
    })
  );
}

export default function CarolSongSuggestionReview({
  onPendingCountChange,
}: CarolSongSuggestionReviewProps) {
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
      await refreshSongbook();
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
      onPendingCountChange?.(payload.suggestions.length);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load song suggestions.",
      );
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange, refreshSongbook]);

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
      const remaining = suggestions.filter((suggestion) => suggestion.id !== id);
      setSuggestions(remaining);
      onPendingCountChange?.(remaining.length);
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
            (song) =>
              !suggestion.isNew && song.slug === suggestion.songSlug,
          );
          const busy = busyId === suggestion.id;
          const currentParts = currentSong?.parts ?? [];
          const partCount = Math.max(
            currentParts.length,
            suggestion.song.parts.length,
          );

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
                    ) : suggestion.isNew ? (
                      "New song submission"
                    ) : (
                      `Song ${suggestion.songSlug}`
                    )}
                  </p>
                  {suggestion.isNew && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Requested song ID:{" "}
                      <span className="font-mono text-foreground">
                        {suggestion.song.slug}
                      </span>
                    </p>
                  )}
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
              <div className="mt-3 rounded-xl border border-border/70 bg-background/50 p-3">
                <p className="mb-2 text-xs font-semibold">Changes</p>
                {currentSong &&
                  currentSong.slug !== suggestion.song.slug && (
                    <div className="mb-3 space-y-1">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Song URL slug
                      </p>
                      <p className="rounded bg-destructive/10 px-2 py-1 font-mono text-xs text-destructive line-through">
                        - {currentSong.slug}
                      </p>
                      <p className="rounded bg-emerald-500/10 px-2 py-1 font-mono text-xs text-emerald-800 dark:text-emerald-200">
                        + {suggestion.song.slug}
                      </p>
                    </div>
                  )}
                {currentSong &&
                  currentSong.title !== suggestion.song.title && (
                    <div className="mb-3 space-y-1">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Title
                      </p>
                      <p className="rounded bg-destructive/10 px-2 py-1 font-malayalam text-sm text-destructive line-through">
                        - {currentSong.title}
                      </p>
                      <p className="rounded bg-emerald-500/10 px-2 py-1 font-malayalam text-sm text-emerald-800 dark:text-emerald-200">
                        + {suggestion.song.title}
                      </p>
                    </div>
                  )}
                <div className="max-h-64 space-y-3 overflow-y-auto">
                  {Array.from({ length: partCount }, (_, index) => {
                    const currentPart = currentParts[index];
                    const proposedPart = suggestion.song.parts[index];
                    const currentText = currentPart
                      ? Array.isArray(currentPart.text)
                        ? currentPart.text.join("\n")
                        : currentPart.text
                      : "";
                    const proposedText = proposedPart
                      ? Array.isArray(proposedPart.text)
                        ? proposedPart.text.join("\n")
                        : proposedPart.text
                      : "";
                    const changes = currentPart
                      ? proposedPart
                        ? diffLines(currentText, proposedText)
                        : currentText
                            .split("\n")
                            .map((text) => ({ kind: "removed" as const, text }))
                      : proposedText
                          .split("\n")
                          .map((text) => ({ kind: "added" as const, text }));

                    return (
                      <section key={`${suggestion.id}-diff-${index}`}>
                        <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Section {index + 1}
                        </p>
                        {currentPart &&
                          proposedPart &&
                          currentPart.type !== proposedPart.type && (
                            <>
                              <p className="rounded bg-destructive/10 px-2 py-1 text-xs text-destructive line-through">
                                - {currentPart.type}
                              </p>
                              <p className="rounded bg-emerald-500/10 px-2 py-1 text-xs text-emerald-800 dark:text-emerald-200">
                                + {proposedPart.type}
                              </p>
                            </>
                          )}
                        <div className="space-y-0.5">
                          {changes.map((change, lineIndex) => (
                            <p
                              key={`${lineIndex}-${change.kind}`}
                              lang="ml"
                              className={`whitespace-pre-wrap rounded px-2 py-0.5 font-malayalam text-xs leading-relaxed ${
                                change.kind === "added"
                                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                                  : change.kind === "removed"
                                    ? "bg-destructive/10 text-destructive line-through"
                                    : "text-muted-foreground"
                              }`}
                            >
                              <span aria-hidden="true" className="mr-2 font-mono">
                                {change.kind === "added"
                                  ? "+"
                                  : change.kind === "removed"
                                    ? "-"
                                    : " "}
                              </span>
                              {change.text || "\u00a0"}
                            </p>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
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
