import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ authorised: false });
  response.cookies.delete("rude_organiser");
  return response;
}
