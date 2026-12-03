export interface CarolSession {
  sessionKey: string;
  activeSongId: string | null;
  version: number;
  updatedAt: string;
  updatedBy: string;
  isLeader: boolean;
}

export interface CarolSessionRow {
  session_key: string;
  active_song_id: string | null;
  version: number | string;
  updated_at: string;
  updated_by: string;
}

export function isCarolSessionRow(value: unknown): value is CarolSessionRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;

  return (
    typeof row.session_key === "string" &&
    (typeof row.active_song_id === "string" || row.active_song_id === null) &&
    (typeof row.version === "number" || typeof row.version === "string") &&
    Number.isFinite(Number(row.version)) &&
    typeof row.updated_at === "string" &&
    typeof row.updated_by === "string"
  );
}

export function toCarolSession(
  row: CarolSessionRow,
  isLeader = false,
): CarolSession {
  return {
    sessionKey: row.session_key,
    activeSongId: row.active_song_id,
    version: Number(row.version),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
    isLeader,
  };
}
