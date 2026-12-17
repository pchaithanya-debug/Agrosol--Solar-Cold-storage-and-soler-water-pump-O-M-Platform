import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST() {
  const store = await cookies();
  store.delete("sunphora_access");
  store.delete("sunphora_refresh");
  return NextResponse.json({ success: true, data: { loggedOut: true } });
}
