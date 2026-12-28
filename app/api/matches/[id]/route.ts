import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { cookies } from "next/headers";
import { getMatch, updateMatch } from "@/lib/match-store";

export async function GET() {
  return NextResponse.json(getMatch());
}

export async function POST(request: Request) {
  const store = await cookies();
  const organiserCode = process.env.ORGANIZER_CODE;
  const cookie = store.get("rude_organiser")?.value;
  const expected = organiserCode
    ? createHmac("sha256", organiserCode).update("rude-cricket-organiser").digest("hex")
    : "";

  if (!organiserCode || cookie !== expected) {
    return NextResponse.json({ error: "Organiser authorisation required" }, { status: 403 });
  }

  const body = await request.json();
  const runs = Number(body.runs ?? 0);
  const label = String(body.label ?? runs);

  if (!Number.isInteger(runs) || runs < 0 || runs > 7) {
    return NextResponse.json({ error: "Invalid runs" }, { status: 400 });
  }

  return NextResponse.json(updateMatch(runs, label, Boolean(body.wicket)));
}
