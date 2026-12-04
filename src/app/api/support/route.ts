import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";
import {
  getCategoryLabel,
  type SupportCategory,
} from "@/lib/support";
import { createSupportTicket, getStudentTickets } from "@/lib/support-store";

const VALID_CATEGORIES: SupportCategory[] = [
  "verifikasi",
  "poin_misi",
  "merchandise",
  "dropbox",
  "lainnya",
];

export async function GET() {
  const auth = await requireSession();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    const data = await getStudentTickets(auth.supabase, auth.user.id);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to load student tickets:", error);
    return NextResponse.json(
      { error: "Gagal memuat riwayat laporan bantuan." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  const rawCategory = typeof body.category === "string" ? body.category : "";
  const category: SupportCategory = VALID_CATEGORIES.includes(
    rawCategory as SupportCategory,
  )
    ? (rawCategory as SupportCategory)
    : "lainnya";

  const rawSubject = typeof body.subject === "string" ? body.subject.trim() : "";
  const subject = rawSubject || `Kendala ${getCategoryLabel(category)}`;

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 8) {
    return NextResponse.json(
      { error: "Jelaskan kendala minimal 8 karakter agar mudah dicek admin." },
      { status: 400 },
    );
  }
  if (message.length > 1500) {
    return NextResponse.json(
      { error: "Pesan laporan maksimal 1500 karakter." },
      { status: 400 },
    );
  }

  try {
    const { data: extraUser } = await auth.supabase
      .from("users")
      .select("nim, email")
      .eq("id", auth.user.id)
      .single();

    const result = await createSupportTicket(auth.supabase, {
      user_id: auth.user.id,
      user_name: auth.profile.full_name || "Mahasiswa",
      user_email: extraUser?.email || auth.user.email || "",
      user_nim: extraUser?.nim || null,
      category,
      subject: subject.slice(0, 120),
      message,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to create support ticket:", error);
    return NextResponse.json(
      { error: "Gagal mengirim laporan bantuan." },
      { status: 500 },
    );
  }
}
