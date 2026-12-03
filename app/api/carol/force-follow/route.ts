import { NextRequest, NextResponse } from "next/server";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import {
  isCarolLeaderRequest,
  requestHasSameOrigin,
} from "@/lib/carol/leader-auth";
import { isCarolSessionRow, toCarolSession } from "@/lib/carol/types";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

export async function POST(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  if (!isCarolLeaderRequest(request)) {
    return NextResponse.json(
      { error: "Leader authorization is required." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !("sessionKey" in body) ||
    body.sessionKey !== CAROL_SESSION_KEY
  ) {
    return NextResponse.json(
      { error: "Invalid Carol session." },
      { status: 400 },
    );
  }

  try {
    const { data, error } = await getCarolSupabaseAdmin().rpc(
      "force_carol_follow",
      { p_session_key: CAROL_SESSION_KEY },
    );

    if (error) {
      if (error.code === "P0002") {
        return NextResponse.json(
          { error: "Select a song before forcing viewers to follow." },
          { status: 409 },
        );
      }

      console.error("Unable to force Carol viewers to follow:", error);
      return NextResponse.json(
        { error: "Unable to update live followers." },
        { status: 503 },
      );
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!isCarolSessionRow(row)) {
      return NextResponse.json(
        { error: "The Carol session has not been initialized." },
        { status: 503 },
      );
    }

    return NextResponse.json({
      session: toCarolSession(row, true),
    });
  } catch (error) {
    console.error("Carol force-follow service is unavailable:", error);
    return NextResponse.json(
      { error: "Carol force-follow is not configured." },
      { status: 503 },
    );
  }
}
