import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";

export async function POST(request: Request) {
  const session = await requireSession({ adminOnly: true });
  if ("errorResponse" in session) return session.errorResponse;

  const { supabase } = session;

  let studentId = "";
  let delta = 0;
  let reason = "";

  try {
    const body = (await request.json()) as {
      studentId?: unknown;
      delta?: unknown;
      reason?: unknown;
    };
    studentId =
      typeof body.studentId === "string" ? body.studentId.trim() : "";
    if (typeof body.delta === "number" && Number.isFinite(body.delta)) {
      delta = Math.round(body.delta);
    }
    reason =
      typeof body.reason === "string" ? body.reason.trim().slice(0, 160) : "";
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!studentId || delta === 0 || delta < -1000 || delta > 1000) {
    return NextResponse.json(
      { error: "Jumlah penyesuaian poin harus antara -1000 sampai 1000 (tidak 0)." },
      { status: 400 },
    );
  }

  if (!reason) {
    return NextResponse.json(
      { error: "Alasan penyesuaian poin wajib diisi." },
      { status: 400 },
    );
  }

  const { data: student, error: fetchError } = await supabase
    .from("users")
    .select("id, full_name, points, role")
    .eq("id", studentId)
    .single();

  if (fetchError || !student || student.role !== "student") {
    return NextResponse.json(
      { error: "Mahasiswa tidak ditemukan." },
      { status: 404 },
    );
  }

  const currentPoints = student.points || 0;
  const newPoints = Math.max(0, currentPoints + delta);
  const appliedDelta = newPoints - currentPoints;

  if (appliedDelta === 0) {
    return NextResponse.json(
      { error: "Poin mahasiswa sudah 0 dan tidak bisa dikurangi lagi." },
      { status: 400 },
    );
  }

  const { error: updateError } = await supabase
    .from("users")
    .update({ points: newPoints })
    .eq("id", studentId);

  if (updateError) {
    return NextResponse.json(
      { error: "Gagal memperbarui poin mahasiswa." },
      { status: 500 },
    );
  }

  await supabase.from("point_transactions").insert({
    user_id: studentId,
    amount: appliedDelta,
    type: "admin_adjust",
    description: `Penyesuaian admin: ${reason}`,
  });

  return NextResponse.json({
    success: true,
    newPoints,
    appliedDelta,
  });
}
