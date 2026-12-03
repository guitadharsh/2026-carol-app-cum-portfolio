import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import type { CarolSession } from "@/lib/carol/types";

const forceFollowVersionKey = `carol-force-follow-version:${CAROL_SESSION_KEY}`;
const forceFollowEnabledKey = `carol-force-follow-enabled:${CAROL_SESSION_KEY}`;

export function isCarolForceFollowEnabled(): boolean {
  if (typeof window === "undefined") return false;

  try {
    return sessionStorage.getItem(forceFollowEnabledKey) === "true";
  } catch (storageError) {
    console.warn("Unable to read Carol force-follow mode:", storageError);
    return false;
  }
}

export function enableCarolForceFollowMode(): void {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(forceFollowEnabledKey, "true");
  } catch (storageError) {
    console.warn("Unable to save Carol force-follow mode:", storageError);
  }
}

export function clearCarolForceFollowMode(): void {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.removeItem(forceFollowEnabledKey);
  } catch (storageError) {
    console.warn("Unable to clear Carol force-follow mode:", storageError);
  }
}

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

    enableCarolForceFollowMode();
    sessionStorage.setItem(forceFollowVersionKey, String(session.version));
    return true;
  } catch (storageError) {
    console.warn("Unable to save Carol force-follow preference:", storageError);
    return true;
  }
}
