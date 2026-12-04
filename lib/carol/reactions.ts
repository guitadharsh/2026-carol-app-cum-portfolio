export const CAROL_REACTION_TYPES = [
  "love",
  "smile",
  "laugh",
  "angry",
  "cry",
  "repeat",
] as const;

export type CarolReactionType = (typeof CAROL_REACTION_TYPES)[number];

export interface CarolReactionEvent {
  id: string;
  session_key: string;
  song_id: string;
  reaction: CarolReactionType;
  created_at: string;
}

export function isCarolReactionType(
  value: unknown,
): value is CarolReactionType {
  return (
    typeof value === "string" &&
    CAROL_REACTION_TYPES.includes(value as CarolReactionType)
  );
}

export function isCarolReactionEvent(
  value: unknown,
): value is CarolReactionEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Record<string, unknown>;

  return (
    typeof event.id === "string" &&
    typeof event.session_key === "string" &&
    typeof event.song_id === "string" &&
    isCarolReactionType(event.reaction) &&
    typeof event.created_at === "string"
  );
}

export function isCarolVisitorId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}
