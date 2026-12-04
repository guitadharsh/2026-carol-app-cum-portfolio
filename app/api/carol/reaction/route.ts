import { NextRequest, NextResponse } from "next/server";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import { isCarolLeaderRequest, requestHasSameOrigin } from "@/lib/carol/leader-auth";
import { isCarolSongId } from "@/lib/carol/songs";
import { getCarolSongbook } from "@/lib/carol/songbook-server";
import {
  isCarolReactionEvent,
  isCarolReactionType,
  isCarolVisitorId,
} from "@/lib/carol/reactions";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  let body: {
    sessionKey?: unknown;
    songId?: unknown;
    reaction?: unknown;
    visitorId?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const isLeader = isCarolLeaderRequest(request);
  if (
    body.sessionKey !== CAROL_SESSION_KEY ||
    typeof body.songId !== "string" ||
    !isCarolReactionType(body.reaction)
  ) {
    return NextResponse.json(
      { error: "Invalid session, song, or reaction." },
      { status: 400 },
    );
  }

  if (!isCarolSongId(body.songId)) {
    try {
      if (!isCarolSongId(body.songId, await getCarolSongbook())) {
        return NextResponse.json(
          { error: "Invalid session, song, or reaction." },
          { status: 400 },
        );
      }
    } catch (error) {
      console.error("Unable to validate the reaction song:", error);
      return NextResponse.json(
        { error: "Unable to validate the Carol songbook." },
        { status: 503 },
      );
    }
  }

  if (body.reaction === "repeat" && !isLeader) {
    return NextResponse.json(
      { error: "Leader authorization is required for a repeat prompt." },
      { status: 401 },
    );
  }

  if (!isLeader && !isCarolVisitorId(body.visitorId)) {
    return NextResponse.json(
      { error: "Unable to identify this browser for reaction limits." },
      { status: 400 },
    );
  }

  try {
    const { data, error } = await getCarolSupabaseAdmin().rpc(
      "record_carol_reaction",
      {
        p_session_key: CAROL_SESSION_KEY,
        p_song_id: body.songId,
        p_reaction: body.reaction,
        p_visitor_id: isLeader ? null : body.visitorId,
        p_is_leader: isLeader,
      },
    );

    if (error) {
      console.error("Unable to record Carol reaction:", error);
      return NextResponse.json(
        { error: "Unable to send this reaction." },
        { status: 503 },
      );
    }

    const result = Array.isArray(data) ? data[0] : data;
    if (!result || typeof result !== "object") {
      return NextResponse.json(
        { error: "The reaction service returned an invalid response." },
        { status: 503 },
      );
    }

    const outcome = result as Record<string, unknown>;
    if (outcome.accepted !== true) {
      const reactionLimitReached = outcome.reason === "reaction_limit";
      return NextResponse.json(
        {
          error: reactionLimitReached
            ? "You have reached the five-reaction limit for this song."
            : "This song is no longer live.",
          code: reactionLimitReached ? "reaction_limit" : "song_changed",
        },
        { status: 409 },
      );
    }

    const event = {
      id: outcome.event_id,
      session_key: CAROL_SESSION_KEY,
      song_id: body.songId,
      reaction: body.reaction,
      created_at: outcome.created_at,
    };
    if (!isCarolReactionEvent(event)) {
      return NextResponse.json(
        { error: "The reaction service returned an invalid event." },
        { status: 503 },
      );
    }

    return NextResponse.json({ event });
  } catch (error) {
    console.error("Carol reaction service is unavailable:", error);
    return NextResponse.json(
      { error: "Carol reactions are not configured." },
      { status: 503 },
    );
  }
}
