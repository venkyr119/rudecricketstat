import { createHmac } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const store = await cookies();
  const organiserCode = process.env.ORGANIZER_CODE;
  const cookie = store.get("rude_organiser")?.value;
  const expected = organiserCode
    ? createHmac("sha256", organiserCode).update("rude-cricket-organiser").digest("hex")
    : "";

  return NextResponse.json({ authorised: Boolean(organiserCode && cookie === expected) });
}
