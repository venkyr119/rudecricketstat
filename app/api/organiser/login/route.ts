import { createHmac } from "crypto";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { code } = await request.json();
  const organiserCode = process.env.ORGANIZER_CODE;

  if (!organiserCode) {
    return NextResponse.json({ error: "Organiser access is not configured" }, { status: 503 });
  }

  if (typeof code !== "string" || code !== organiserCode) {
    return NextResponse.json({ error: "Incorrect organiser code" }, { status: 401 });
  }

  const token = createHmac("sha256", organiserCode).update("rude-cricket-organiser").digest("hex");
  const response = NextResponse.json({ authorised: true });
  response.cookies.set("rude_organiser", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 12
  });
  return response;
}
