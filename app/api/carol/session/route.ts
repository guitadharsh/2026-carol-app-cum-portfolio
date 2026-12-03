import { NextRequest, NextResponse } from "next/server";
import { CAROL_SESSION_KEY } from "@/lib/carol/constants";
import { isCarolLeaderRequest } from "@/lib/carol/leader-auth";
import { isCarolSessionRow, toCarolSession } from "@/lib/carol/types";
import { getCarolSupabaseAdmin } from "@/lib/carol/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessionKey =
    request.nextUrl.searchParams.get("sessionKey") ?? CAROL_SESSION_KEY;

  if (sessionKey !== CAROL_SESSION_KEY) {
    return NextResponse.json(
      { error: "Unknown Carol session." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { data, error } = await getCarolSupabaseAdmin().rpc(
      "get_or_create_carol_session",
      { p_session_key: sessionKey },
    );

    if (error) {
      console.error("Unable to read Carol session:", error);
      return NextResponse.json(
        { error: "Unable to load the Carol session." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!isCarolSessionRow(row)) {
      return NextResponse.json(
        { error: "The Carol session has not been initialized." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        session: toCarolSession(
          row,
          isCarolLeaderRequest(request),
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Carol session service is unavailable:", error);
    return NextResponse.json(
      { error: "Carol synchronization is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
