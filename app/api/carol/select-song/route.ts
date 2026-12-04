import { NextRequest, NextResponse } from "next/server";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import { isCarolLeaderRequest, requestHasSameOrigin } from "@/lib/carol/leader-auth";
import { isCarolSongId } from "@/lib/carol/songs";
import { getCarolSongbook } from "@/lib/carol/songbook-server";
import { isCarolSessionRow, toCarolSession } from "@/lib/carol/types";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

export async function POST(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  if (!isCarolLeaderRequest(request)) {
    return NextResponse.json({ error: "Leader authorization is required." }, { status: 401 });
  }

  let body: { sessionKey?: unknown; songId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const songId = body.songId;
  if (
    body.sessionKey !== CAROL_SESSION_KEY ||
    !(songId === null || typeof songId === "string")
  ) {
    return NextResponse.json({ error: "Invalid session or song." }, { status: 400 });
  }

  if (typeof songId === "string" && !isCarolSongId(songId)) {
    try {
      if (!isCarolSongId(songId, await getCarolSongbook())) {
        return NextResponse.json(
          { error: "Invalid session or song." },
          { status: 400 },
        );
      }
    } catch (error) {
      console.error("Unable to validate the selected Carol song:", error);
      return NextResponse.json(
        { error: "Unable to validate the Carol songbook." },
        { status: 503 },
      );
    }
  }

  try {
    const { data, error } = await getCarolSupabaseAdmin().rpc("select_carol_song", {
      p_session_key: CAROL_SESSION_KEY,
      p_song_id: songId,
      p_updated_by: "leader",
    });

    if (error) {
      console.error("Unable to update Carol song:", error);
      return NextResponse.json(
        { error: "Unable to update the shared song." },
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
    console.error("Carol song selection service is unavailable:", error);
    return NextResponse.json(
      { error: "Carol synchronization is not configured." },
      { status: 503 },
    );
  }
}
