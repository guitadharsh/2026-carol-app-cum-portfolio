import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import type { CarolSession } from "@/lib/carol/types";

const forceFollowVersionKey = `carol-force-follow-version:${CAROL_SESSION_KEY}`;

export function consumeCarolForceFollow(session: CarolSession): boolean {
  if (
    typeof window === "undefined" ||
    session.updatedBy !== "leader_force_follow" ||
    !session.activeSongId
  ) {
    return false;
  }

  try {
    const lastSeenVersion = Number(
      sessionStorage.getItem(forceFollowVersionKey) ?? "0",
    );
    if (Number.isFinite(lastSeenVersion) && session.version <= lastSeenVersion) {
      return false;
    }

    sessionStorage.setItem(forceFollowVersionKey, String(session.version));
    return true;
  } catch (storageError) {
    console.warn("Unable to save Carol force-follow preference:", storageError);
    return true;
  }
}
