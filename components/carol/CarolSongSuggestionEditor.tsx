"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { LoaderCircle, Plus, Trash2, X } from "lucide-react";
import type { CarolSong, CarolSongPart } from "@/lib/carol/songbook-types";

interface CarolSongSuggestionEditorProps {
  song: CarolSong;
  open: boolean;
  onClose: () => void;
  isNew?: boolean;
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

function createDraft(song: CarolSong, isNew: boolean): CarolSong {
  return isNew
    ? {
        slug: "",
        title: "",
        parts: [{ type: "stanza", text: "" }],
      }
    : copySong(song);
}

export default function CarolSongSuggestionEditor({
  song,
  open,
  onClose,
  isNew = false,
}: CarolSongSuggestionEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => createDraft(song, isNew));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const closeDialog = () => {
    if (saving) return;
    setDraft(createDraft(song, isNew));
    setSaveError(null);
    setSubmitted(false);
    onClose();
  };

  const updateDraft = (update: (current: CarolSong) => CarolSong) => {
    setDraft((current) => update(current));
  };

  const updatePart = (index: number, patch: Partial<CarolSongPart>) => {
    updateDraft((current) => ({
      ...current,
      parts: current.parts.map((part, partIndex) =>
        partIndex === index ? { ...part, ...patch } : part,
      ),
    }));
  };

  const submitSuggestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || submitted) return;

    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch("/api/carol/song-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isNew,
          originalSlug: isNew ? undefined : song.slug,
          song: {
            ...draft,
            title: draft.title.trim(),
            parts: draft.parts.map((part) => ({
              ...part,
              text: Array.isArray(part.text) ? part.text : part.text.trim(),
            })),
          },
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to submit the suggestion.");
      }
      setSubmitted(true);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to submit the suggestion.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="carol-song-suggestion-title"
      onClose={() => {
        if (open) closeDialog();
      }}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
      className="carol-picker-dialog m-auto max-h-[90dvh] w-[calc(100%-1rem)] max-w-3xl overflow-hidden rounded-3xl border border-border bg-background p-0 text-foreground shadow-2xl"
    >
      <div className="flex max-h-[90dvh] min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id="carol-song-suggestion-title"
              className="text-lg font-semibold text-foreground"
            >
              {submitted
                ? "Suggestion submitted"
                : isNew
                  ? "Suggest a new song"
                  : "Suggest a correction"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {submitted
                ? "An admin will review it before it goes live."
                : isNew
                  ? "New song submission"
                  : `Correction for ${song.title}`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close suggestion editor"
            onClick={closeDialog}
            disabled={saving}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {submitted ? (
          <div className="p-5">
            <p role="status" className="text-sm text-primary">
              Thank you. Your song suggestion is waiting for admin review.
            </p>
            <button
              type="button"
              onClick={closeDialog}
              className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Done
            </button>
          </div>
        ) : (
          <form
            onSubmit={submitSuggestion}
            className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5"
          >
            <p className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">
              {isNew
                ? "Your new song will be reviewed by an admin before it appears in the songbook."
                : "Your changes will be submitted for review and won’t appear in the songbook until an admin approves them."}
            </p>
            <label
              htmlFor="carol-public-song-title"
              className="mb-1.5 block text-sm font-medium"
            >
              Song title
            </label>
            <input
              id="carol-public-song-title"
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
              htmlFor="carol-public-song-slug"
              className="mb-1.5 block text-sm font-medium"
            >
              Song URL slug
            </label>
            <input
              id="carol-public-song-slug"
              required
              maxLength={100}
              pattern={
                isNew
                  ? "[a-z0-9]+(-[a-z0-9]+)*"
                  : "[a-z0-9]+([ -][a-z0-9]+)*"
              }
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
              <span className="font-mono">
                /carol/{draft.slug || "song-slug"}
              </span>
            </p>
            {isNew && (
              <>
                <p className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">
                  The slug is searchable after an admin approves the song.
                </p>
              </>
            )}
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
                  key={`${draft.slug}-suggestion-part-${index}`}
                  className="rounded-2xl border border-border/80 bg-card/60 p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label
                      htmlFor={`carol-public-song-part-${index}`}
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
                    id={`carol-public-song-part-${index}`}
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
                onClick={closeDialog}
                disabled={saving}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {saving && (
                  <LoaderCircle
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {saving ? "Submitting…" : "Submit for review"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
