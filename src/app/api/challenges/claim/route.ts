import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";

export async function POST(request: Request) {
  const session = await requireSession();
  if ("errorResponse" in session) return session.errorResponse;

  const { supabase, user, profile } = session;

  let challengeId = "";
  try {
    const body = (await request.json()) as { challengeId?: unknown };
    challengeId =
      typeof body.challengeId === "string" ? body.challengeId.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!challengeId) {
    return NextResponse.json(
      { error: "ID misi wajib diisi." },
      { status: 400 },
    );
  }

  const { data: challenge, error: chError } = await supabase
    .from("challenges")
    .select("id, title, reward_points")
    .eq("id", challengeId)
    .single();

  if (chError || !challenge) {
    return NextResponse.json(
      { error: "Misi tidak ditemukan." },
      { status: 404 },
    );
  }

  // Atomic claim guard: only completed & unclaimed challenge rows transition
  const { data: lockedUc, error: lockError } = await supabase
    .from("user_challenges")
    .update({
      is_claimed: true,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id)
    .eq("challenge_id", challengeId)
    .eq("is_completed", true)
    .eq("is_claimed", false)
    .select("id")
    .single();

  if (lockError || !lockedUc) {
    return NextResponse.json(
      { error: "Misi belum selesai atau reward sudah diklaim." },
      { status: 409 },
    );
  }

  const newPoints = (profile.points || 0) + challenge.reward_points;
  const { error: pointsError } = await supabase
    .from("users")
    .update({ points: newPoints })
    .eq("id", user.id);

  if (pointsError) {
    // Compensate claim status
    await supabase
      .from("user_challenges")
      .update({ is_claimed: false, updated_at: new Date().toISOString() })
      .eq("id", lockedUc.id);

    return NextResponse.json(
      { error: "Gagal menambahkan poin reward misi." },
      { status: 500 },
    );
  }

  await supabase.from("point_transactions").insert({
    user_id: user.id,
    amount: challenge.reward_points,
    type: "challenge",
    description: `Reward misi: ${challenge.title}`,
  });

  return NextResponse.json({
    success: true,
    reward: challenge.reward_points,
    message: `+${challenge.reward_points} poin!`,
  });
}
