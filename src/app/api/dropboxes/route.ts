import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";
import { getDropBoxes } from "@/lib/dropbox-store";

export async function GET() {
  const auth = await requireSession();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    const data = await getDropBoxes(auth.supabase);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to fetch drop-boxes:", error);
    return NextResponse.json(
      { error: "Gagal memuat status drop-box kampus." },
      { status: 500 },
    );
  }
}
