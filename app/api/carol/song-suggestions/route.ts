import { NextRequest, NextResponse } from "next/server";
import {
  hashRequestIp,
  isCarolLeaderRequest,
  requestHasSameOrigin,
} from "@/lib/carol/leader-auth";
import {
  countPendingCarolSongEditSuggestions,
  listPendingCarolSongEditSuggestions,
  reviewCarolSongEditSuggestion,
  submitCarolSongEditSuggestion,
} from "@/lib/carol/song-suggestions-server";
import { isCarolSong } from "@/lib/carol/songbook-types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!requestHasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  }

  let body: { song?: unknown; isNew?: unknown; originalSlug?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (
    !isCarolSong(body.song) ||
    (body.isNew !== undefined && typeof body.isNew !== "boolean") ||
    (body.originalSlug !== undefined &&
      (typeof body.originalSlug !== "string" ||
        !/^[a-z0-9]+(?:[ -][a-z0-9]+)*$/.test(body.originalSlug)))
  ) {
    return NextResponse.json(
      { error: "Enter a title and at least one valid song section." },
      { status: 400 },
    );
  }

  try {
    const suggestionId = await submitCarolSongEditSuggestion(
      body.song,
      body.isNew === true,
      hashRequestIp(request),
      body.isNew === true
        ? undefined
        : typeof body.originalSlug === "string"
          ? body.originalSlug
          : body.song.slug,
    );
    return NextResponse.json(
      { suggestionId },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to submit the suggestion.";
    if (message.includes("Suggestion limit reached")) {
      return NextResponse.json(
        { error: "Suggestion limit reached. Try again later." },
        { status: 429 },
      );
    }
    if (message.includes("could not be found")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (message.includes("already in use") || message.includes("valid song ID")) {
      return NextResponse.json({ error: message }, { status: 409 });
    }

    console.error("Unable to submit a Carol song suggestion:", error);
    return NextResponse.json(
      { error: "Unable to submit the song suggestion." },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest) {
  if (!isCarolLeaderRequest(request)) {
    return NextResponse.json(
      { error: "Leader authorization is required." },
      { status: 401 },
    );
  }

  try {
    if (request.nextUrl.searchParams.get("count") === "1") {
      const pendingCount = await countPendingCarolSongEditSuggestions();
      return NextResponse.json(
        { pendingCount },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const suggestions = await listPendingCarolSongEditSuggestions();
    return NextResponse.json(
      { suggestions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to load Carol song suggestions:", error);
    return NextResponse.json(
      { error: "Unable to load song suggestions." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function PATCH(request: NextRequest) {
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

  let body: { id?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (
    typeof body.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      body.id,
    ) ||
    (body.action !== "approve" && body.action !== "reject")
  ) {
    return NextResponse.json(
      { error: "Invalid suggestion or review action." },
      { status: 400 },
    );
  }

  try {
    await reviewCarolSongEditSuggestion(body.id, body.action);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to review the suggestion.";
    if (message.includes("already been reviewed")) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message.includes("could not be found")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }

    console.error("Unable to review a Carol song suggestion:", error);
    return NextResponse.json(
      { error: "Unable to review the song suggestion." },
      { status: 503 },
    );
  }
}
