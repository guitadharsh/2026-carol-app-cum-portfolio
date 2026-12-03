import {
  createHmac,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import type { NextRequest } from "next/server";
import { CAROL_LEADER_COOKIE, CAROL_SESSION_KEY } from "./constants";

interface LeaderTokenPayload {
  sessionKey: string;
  expiresAt: number;
}

function getCookieSecret(): string {
  const secret = process.env.CAROL_LEADER_COOKIE_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "Carol leader authentication requires a cookie secret of at least 32 characters.",
    );
  }
  return secret;
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function verifyLeaderToken(token: string | undefined): boolean {
  if (!token) return false;

  try {
    const secret = getCookieSecret();
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;

    const expected = sign(payload, secret);
    const suppliedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (
      suppliedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(suppliedBuffer, expectedBuffer)
    ) {
      return false;
    }

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as LeaderTokenPayload;

    return (
      decoded.sessionKey === CAROL_SESSION_KEY &&
      Number.isFinite(decoded.expiresAt) &&
      decoded.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}

export function isCarolLeaderRequest(request: NextRequest): boolean {
  return verifyLeaderToken(
    request.cookies.get(CAROL_LEADER_COOKIE)?.value,
  );
}

export function createLeaderToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      sessionKey: CAROL_SESSION_KEY,
      expiresAt: Date.now() + 4 * 60 * 60 * 1000,
    } satisfies LeaderTokenPayload),
  ).toString("base64url");

  return `${payload}.${sign(payload, getCookieSecret())}`;
}

export function requestHasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  return origin === new URL(request.url).origin;
}

export function hashRequestIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    forwardedFor?.split(",").pop()?.trim() ||
    "unknown";
  return createHash("sha256")
    .update(`${getCookieSecret()}:${ip}`)
    .digest("hex");
}
