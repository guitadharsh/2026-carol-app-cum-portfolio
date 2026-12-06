"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";
import CarolSongSuggestionReview from "@/components/carol/CarolSongSuggestionReview";
import type { CarolSong, CarolSongPart } from "@/lib/carol/songbook-types";

function createSongSlug(songs: readonly CarolSong[]): string {
  let number = songs.length + 1;
  let slug = `carol-song-${String(number).padStart(2, "0")}`;
  while (songs.some((song) => song.slug === slug)) {
    number += 1;
    slug = `carol-song-${String(number).padStart(2, "0")}`;
  }
  return slug;
}

function copySong(song: CarolSong): CarolSong {
  return {
    ...song,
    parts: song.parts.map((part) => ({
      ...part,
      text: Array.isArray(part.text) ? part.text.join("\n") : part.text,
    })),
  };
}

export default function CarolSongbookEditor() {
  const { songs, loading, syncing, refresh, saveSong } = useCarolSongbook();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<CarolSong | null>(null);
  const [originalSlug, setOriginalSlug] = useState<string | null>(null);
  const [reviewingSuggestions, setReviewingSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [pendingSuggestionCount, setPendingSuggestionCount] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    const updatePendingCount = async () => {
      try {
        const response = await fetch("/api/carol/song-suggestions?count=1", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          pendingCount?: unknown;
          error?: string;
        };
        if (
          !response.ok ||
          typeof payload.pendingCount !== "number" ||
          !Number.isInteger(payload.pendingCount)
        ) {
          throw new Error(payload.error ?? "Unable to check pending suggestions.");
        }
        if (active) setPendingSuggestionCount(payload.pendingCount);
      } catch (error) {
        if (active) {
          console.warn("Unable to check pending Carol suggestions:", error);
        }
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void updatePendingCount();
    };
    void updatePendingCount();
    const interval = window.setInterval(refreshWhenVisible, 60_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dialogOpen && !dialog.open) dialog.showModal();
    else if (!dialogOpen && dialog.open) dialog.close();
  }, [dialogOpen]);

  const editSong = (song: CarolSong) => {
    setReviewingSuggestions(false);
    setDraft(copySong(song));
    setOriginalSlug(song.slug);
    setSaveError(null);
    setNotice(null);
  };

  const addSong = () => {
    setReviewingSuggestions(false);
    setDraft({
      slug: createSongSlug(songs),
      title: "",
      parts: [{ type: "stanza", text: "" }],
    });
    setOriginalSlug(null);
    setSaveError(null);
    setNotice(null);
  };

  const updateDraft = (update: (current: CarolSong) => CarolSong) => {
    setDraft((current) => (current ? update(current) : current));
  };

  const updatePart = (index: number, patch: Partial<CarolSongPart>) => {
    updateDraft((current) => ({
      ...current,
      parts: current.parts.map((part, partIndex) =>
        partIndex === index ? { ...part, ...patch } : part,
      ),
    }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || saving) return;

    setSaving(true);
    setSaveError(null);
    try {
      await saveSong(
        {
          ...draft,
          title: draft.title.trim(),
          parts: draft.parts.map((part) => ({
            ...part,
            text: Array.isArray(part.text) ? part.text : part.text.trim(),
          })),
        },
        originalSlug ?? undefined,
      );
      setDraft(null);
      setOriginalSlug(null);
      setNotice("Song saved and shared with everyone.");
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to save this song.",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setDraft(null);
    setOriginalSlug(null);
    setReviewingSuggestions(false);
    setSaveError(null);
  };

  const syncSongbook = async () => {
    setSyncFeedback(null);
    try {
      await refresh();
    } catch (error) {
      setSyncFeedback(
        error instanceof Error ? error.message : "Unable to sync the songbook.",
      );
    }
  };

  return (
    <>
      <div className="flex shrink-0 items-center gap-1">
        <div className="relative">
          <button
            type="button"
            aria-label={
              pendingSuggestionCount > 0
                ? `Edit songbook, ${pendingSuggestionCount} pending suggestions`
                : "Edit songbook"
            }
            title={
              pendingSuggestionCount > 0
                ? `${pendingSuggestionCount} pending song suggestions`
                : "Edit songbook"
            }
            disabled={loading || syncing}
            onClick={() => {
              setNotice(null);
              setReviewingSuggestions(false);
              setDialogOpen(true);
            }}
            className="grid size-9 place-items-center rounded-xl border border-border bg-card text-foreground transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          {pendingSuggestionCount > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-1.5 -top-1.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-white shadow-sm"
            >
              {pendingSuggestionCount > 99 ? "99+" : pendingSuggestionCount}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label="Sync songbook from server"
          title="Sync songbook from server"
          disabled={loading || syncing}
          onClick={() => void syncSongbook()}
          className="grid size-9 place-items-center rounded-xl border border-border bg-card text-foreground transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </button>
        {syncFeedback && (
          <>
            <span
              role="status"
              title={syncFeedback}
              className="max-w-16 truncate text-[10px] text-destructive"
            >
              Sync failed
            </span>
            <span className="sr-only" role="status">
              {syncFeedback}
            </span>
          </>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="carol-song-editor-title"
        onClose={() => {
          setDialogOpen(false);
          setDraft(null);
          setOriginalSlug(null);
          setReviewingSuggestions(false);
          setSaveError(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !saving) closeDialog();
        }}
        className="carol-picker-dialog m-auto max-h-[90dvh] w-[calc(100%-1rem)] max-w-3xl overflow-hidden rounded-3xl border border-border bg-background p-0 text-foreground shadow-2xl"
      >
        <div className="flex max-h-[90dvh] min-h-0 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <h2
                id="carol-song-editor-title"
                className="text-lg font-semibold text-foreground"
              >
                {reviewingSuggestions
                  ? "Review suggestions"
                  : draft
                    ? originalSlug !== null
                      ? "Edit song"
                      : "Add song"
                    : "Song editor"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {reviewingSuggestions
                  ? "Approve corrections to publish them."
                  : "Changes are saved for all visitors."}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close song editor"
              onClick={closeDialog}
              disabled={saving}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          {reviewingSuggestions && !draft ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
              <button
                type="button"
                onClick={() => setReviewingSuggestions(false)}
                className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-xs font-medium transition hover:bg-secondary"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to songs
              </button>
              <CarolSongSuggestionReview
                onPendingCountChange={setPendingSuggestionCount}
              />
            </div>
          ) : !draft ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
              <button
                type="button"
                onClick={() => setReviewingSuggestions(true)}
                className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary/10"
              >
                Review song suggestions
              </button>
              <button
                type="button"
                onClick={addSong}
                className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add a new song
              </button>
              {notice && (
                <p role="status" className="mb-3 text-sm text-primary">
                  {notice}
                </p>
              )}
              <ul className="divide-y divide-border/70">
                {songs.map((song, index) => (
                  <li
                    key={`${song.slug}-${index}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="w-7 shrink-0 font-mono text-xs tabular-nums text-primary/70">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span
                        lang="ml"
                        className="truncate font-malayalam text-base text-foreground"
                      >
                        {song.title}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => editSong(song)}
                      aria-label={`Edit ${song.title}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-secondary"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5"
            >
              <label
                htmlFor="carol-song-title"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Song title
              </label>
              <input
                id="carol-song-title"
                autoFocus
                required
                maxLength={200}
                lang="ml"
                value={draft.title}
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                className="mb-4 w-full rounded-xl border border-input bg-card px-3 py-2.5 font-malayalam text-base outline-none focus:ring-2 focus:ring-ring"
              />
              <label
                htmlFor="carol-song-slug"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Song URL slug
              </label>
              <input
                id="carol-song-slug"
                required
                maxLength={100}
                pattern="[a-z0-9]+([ -][a-z0-9]+)*"
                autoCapitalize="none"
                spellCheck={false}
                value={draft.slug}
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    slug: event.target.value
                      .toLowerCase()
                      .replace(/\s+/g, "-"),
                  }))
                }
                className="mb-1.5 w-full rounded-xl border border-input bg-card px-3 py-2.5 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <p className="mb-4 text-xs text-muted-foreground">
                Use lowercase letters, numbers, and hyphens for new IDs. Link:{" "}
                <span className="font-mono">/carol/{draft.slug || "song-slug"}</span>
              </p>

              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Lyrics</h3>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((current) => ({
                      ...current,
                      parts: [...current.parts, { type: "stanza", text: "" }],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-xs font-medium transition hover:bg-secondary"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add section
                </button>
              </div>

              <div className="space-y-3">
                {draft.parts.map((part, index) => (
                  <section
                    key={`${draft.slug}-part-${index}`}
                    className="rounded-2xl border border-border/80 bg-card/60 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <label
                        htmlFor={`carol-song-part-${index}`}
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Section {index + 1}
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Section ${index + 1} type`}
                          value={part.type}
                          onChange={(event) => {
                            const type = event.target.value;
                            if (type === "stanza" || type === "chorus") {
                              updatePart(index, { type });
                            }
                          }}
                          className="rounded-lg border border-input bg-background px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="stanza">Stanza</option>
                          <option value="chorus">Chorus</option>
                        </select>
                        {draft.parts.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove section ${index + 1}`}
                            onClick={() =>
                              updateDraft((current) => ({
                                ...current,
                                parts: current.parts.filter(
                                  (_, partIndex) => partIndex !== index,
                                ),
                              }))
                            }
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      id={`carol-song-part-${index}`}
                      required
                      rows={Math.min(
                        12,
                        Math.max(
                          4,
                          (Array.isArray(part.text)
                            ? part.text.join("\n")
                            : part.text
                          ).split("\n").length,
                        ),
                      )}
                      lang="ml"
                      value={Array.isArray(part.text) ? part.text.join("\n") : part.text}
                      onChange={(event) =>
                        updatePart(index, { text: event.target.value })
                      }
                      className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 font-malayalam text-base leading-relaxed outline-none focus:ring-2 focus:ring-ring"
                    />
                  </section>
                ))}
              </div>

              {saveError && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {saveError}
                </p>
              )}
              <div className="sticky bottom-0 mt-4 flex justify-end gap-2 border-t border-border/70 bg-background/95 py-3 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setSaveError(null);
                  }}
                  disabled={saving}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-secondary disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !draft.title.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving && (
                    <LoaderCircle
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  {saving ? "Saving…" : "Save song"}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
