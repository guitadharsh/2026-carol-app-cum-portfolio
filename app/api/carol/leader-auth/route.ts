import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  CAROL_LEADER_COOKIE,
  CAROL_SESSION_KEY,
} from "@/lib/carol/constants";
import {
  createLeaderToken,
  hashRequestIp,
  isCarolLeaderRequest,
  requestHasSameOrigin,
} from "@/lib/carol/leader-auth";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

const COOKIE_LIFETIME_SECONDS = 4 * 60 * 60;

function pinMatches(provided: string, expected: string): boolean {
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function setLeaderCookie(response: NextResponse, token: string) {
  response.cookies.set(CAROL_LEADER_COOKIE, token, {
    httpOnly: true,
    maxAge: COOKIE_LIFETIME_SECONDS,
    path: "/api/carol",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    isLeader: isCarolLeaderRequest(request),
    sessionKey: CAROL_SESSION_KEY,
  });
}

export async function POST(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const expectedPin = process.env.CAROL_LEADER_PIN;
  if (
    !expectedPin ||
    expectedPin.length < 8 ||
    !process.env.CAROL_LEADER_COOKIE_SECRET ||
    process.env.CAROL_LEADER_COOKIE_SECRET.length < 32
  ) {
    return NextResponse.json(
      { error: "Carol leader access is not configured." },
      { status: 503 },
    );
  }

  let body: { pin?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (
    typeof body.pin !== "string" ||
    body.pin.length < 8 ||
    body.pin.length > 128
  ) {
    return NextResponse.json({ error: "Enter a valid leader PIN." }, { status: 400 });
  }

  try {
    const admin = getCarolSupabaseAdmin();
    const { data: allowed, error } = await admin.rpc(
      "consume_carol_leader_login_attempt",
      {
        p_ip_hash: hashRequestIp(request),
        p_limit: 5,
        p_window_seconds: 900,
      },
    );

    if (error) {
      console.error("Unable to check Carol leader login limit:", error);
      return NextResponse.json(
        { error: "Leader access is temporarily unavailable." },
        { status: 503 },
      );
    }

    if (allowed !== true) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in 15 minutes." },
        { status: 429 },
      );
    }

    if (!pinMatches(body.pin, expectedPin)) {
      return NextResponse.json({ error: "Incorrect leader PIN." }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    setLeaderCookie(response, createLeaderToken());
    return response;
  } catch (error) {
    console.error("Carol leader authentication is unavailable:", error);
    return NextResponse.json(
      { error: "Leader access is not configured." },
      { status: 503 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(CAROL_LEADER_COOKIE, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/api/carol",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
