import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";
import { checkAndAwardBadges } from "@/lib/badges";
import { updateChallengeProgress } from "@/lib/challenges";

const DEFAULT_SUBMISSION_POINTS = 10;
const MIN_SUBMISSION_POINTS = 1;
const MAX_SUBMISSION_POINTS = 500;

export async function POST(request: Request) {
  const session = await requireSession({ adminOnly: true });
  if ("errorResponse" in session) return session.errorResponse;

  const { supabase } = session;

  let submissionId = "";
  let action = "";
  let points = DEFAULT_SUBMISSION_POINTS;
  let reason = "";

  try {
    const body = (await request.json()) as {
      submissionId?: unknown;
      action?: unknown;
      points?: unknown;
      reason?: unknown;
    };
    submissionId =
      typeof body.submissionId === "string" ? body.submissionId.trim() : "";
    action = typeof body.action === "string" ? body.action.trim() : "";
    reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";

    if (typeof body.points === "number" && Number.isFinite(body.points)) {
      points = Math.round(body.points);
    }
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!submissionId || (action !== "approve" && action !== "reject")) {
    return NextResponse.json(
      { error: "Parameter verifikasi tidak valid." },
      { status: 400 },
    );
  }

  if (
    action === "approve" &&
    (points < MIN_SUBMISSION_POINTS || points > MAX_SUBMISSION_POINTS)
  ) {
    return NextResponse.json(
      {
        error: `Poin harus antara ${MIN_SUBMISSION_POINTS} hingga ${MAX_SUBMISSION_POINTS}.`,
      },
      { status: 400 },
    );
  }

  const nextStatus = action === "approve" ? "approved" : "rejected";
  const pointsEarned = action === "approve" ? points : 0;

  // Atomic state guard: transition only if still pending
  const { data: lockedSubmission, error: lockError } = await supabase
    .from("waste_submissions")
    .update({ status: nextStatus, points_earned: pointsEarned })
    .eq("id", submissionId)
    .eq("status", "pending")
    .select("id, user_id, category")
    .single();

  if (lockError || !lockedSubmission) {
    return NextResponse.json(
      { error: "Setoran ini tidak ditemukan atau sudah diverifikasi sebelumnya." },
      { status: 409 },
    );
  }

  const jenisLabel =
    lockedSubmission.category === "plastic" ? "plastik" : "kertas";

  if (action === "reject") {
    await supabase.from("point_transactions").insert({
      user_id: lockedSubmission.user_id,
      amount: 0,
      type: "submission",
      description: reason
        ? `Setoran ${jenisLabel} ditolak: ${reason}`
        : `Setoran ${jenisLabel} ditolak`,
    });

    return NextResponse.json({ success: true, status: "rejected", reason });
  }

  const { data: targetUser, error: userFetchError } = await supabase
    .from("users")
    .select("points")
    .eq("id", lockedSubmission.user_id)
    .single();

  if (userFetchError || !targetUser) {
    await supabase
      .from("waste_submissions")
      .update({ status: "pending", points_earned: 0 })
      .eq("id", submissionId);

    return NextResponse.json(
      { error: "Akun mahasiswa tidak ditemukan." },
      { status: 404 },
    );
  }

  const updatedPoints = (targetUser.points || 0) + points;
  const { error: pointsUpdateError } = await supabase
    .from("users")
    .update({ points: updatedPoints })
    .eq("id", lockedSubmission.user_id);

  if (pointsUpdateError) {
    await supabase
      .from("waste_submissions")
      .update({ status: "pending", points_earned: 0 })
      .eq("id", submissionId);

    return NextResponse.json(
      { error: "Gagal menambahkan poin mahasiswa." },
      { status: 500 },
    );
  }

  await supabase.from("point_transactions").insert({
    user_id: lockedSubmission.user_id,
    amount: points,
    type: "submission",
    description: `Setoran ${jenisLabel} disetujui`,
  });

  const newBadges = await checkAndAwardBadges(
    lockedSubmission.user_id,
    supabase,
  );
  await updateChallengeProgress(
    lockedSubmission.user_id,
    lockedSubmission.category,
    supabase,
  );

  return NextResponse.json({
    success: true,
    status: "approved",
    points,
    newBadges: newBadges.map((b) => b.name),
  });
}
