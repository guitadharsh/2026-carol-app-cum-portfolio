import { NextRequest, NextResponse } from "next/server";
import {
  isCarolLeaderRequest,
  requestHasSameOrigin,
} from "@/lib/carol/leader-auth";
import { getCarolSongbook, saveCarolSong } from "@/lib/carol/songbook-server";
import { isCarolSong } from "@/lib/carol/songbook-types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const songs = await getCarolSongbook();
    return NextResponse.json(
      { songs },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Carol songbook is unavailable:", error);
    return NextResponse.json(
      { error: "Unable to load saved songs." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function PUT(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  if (!isCarolLeaderRequest(request)) {
    return NextResponse.json(
      { error: "Admin authorization is required." },
      { status: 401 },
    );
  }

  let body: { song?: unknown; originalSlug?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (!isCarolSong(body.song)) {
    return NextResponse.json(
      { error: "Enter a title and at least one valid song section." },
      { status: 400 },
    );
  }
  if (
    body.originalSlug !== undefined &&
    (typeof body.originalSlug !== "string" ||
      !/^[a-z0-9]+(?:[ -][a-z0-9]+)*$/.test(body.originalSlug))
  ) {
    return NextResponse.json(
      { error: "Enter a valid previous song ID." },
      { status: 400 },
    );
  }

  try {
    const songs = await saveCarolSong(
      body.song,
      body.originalSlug,
    );
    return NextResponse.json(
      { songs },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to save the Carol song:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to save this song.",
      },
      { status: 503 },
    );
  }
}
