import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";

export async function POST(request: Request) {
  const session = await requireSession({ adminOnly: true });
  if ("errorResponse" in session) return session.errorResponse;

  const { supabase } = session;

  let redemptionId = "";
  let action = "";
  try {
    const body = (await request.json()) as {
      redemptionId?: unknown;
      action?: unknown;
    };
    redemptionId =
      typeof body.redemptionId === "string" ? body.redemptionId.trim() : "";
    action = typeof body.action === "string" ? body.action.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!redemptionId || (action !== "complete" && action !== "cancel")) {
    return NextResponse.json(
      { error: "Parameter klaim tidak valid." },
      { status: 400 },
    );
  }

  const nextStatus = action === "complete" ? "completed" : "cancelled";

  // Atomic state guard: only pending redemptions can transition
  const { data: lockedRedemption, error: lockError } = await supabase
    .from("redemptions")
    .update({ status: nextStatus })
    .eq("id", redemptionId)
    .eq("status", "pending")
    .select(
      "id, user_id, merchandise_id, merchandise ( id, name, points_required, stock )",
    )
    .single();

  if (lockError || !lockedRedemption) {
    return NextResponse.json(
      { error: "Klaim tidak ditemukan atau sudah diproses sebelumnya." },
      { status: 409 },
    );
  }

  if (action === "complete") {
    return NextResponse.json({ success: true, status: "completed" });
  }

  const merch = lockedRedemption.merchandise as unknown as {
    id: string;
    name: string;
    points_required: number;
    stock: number;
  } | null;

  const refundPoints = merch?.points_required || 0;

  if (refundPoints > 0) {
    const { data: targetUser } = await supabase
      .from("users")
      .select("points")
      .eq("id", lockedRedemption.user_id)
      .single();

    const { error: refundError } = await supabase
      .from("users")
      .update({ points: (targetUser?.points || 0) + refundPoints })
      .eq("id", lockedRedemption.user_id);

    if (refundError) {
      await supabase
        .from("redemptions")
        .update({ status: "pending" })
        .eq("id", redemptionId);

      return NextResponse.json(
        { error: "Gagal mengembalikan poin mahasiswa." },
        { status: 500 },
      );
    }

    await supabase.from("point_transactions").insert({
      user_id: lockedRedemption.user_id,
      amount: refundPoints,
      type: "admin_adjust",
      description: `Pembatalan klaim: ${merch?.name || "Merchandise"}`,
    });
  }

  if (merch) {
    await supabase
      .from("merchandise")
      .update({ stock: (merch.stock || 0) + 1 })
      .eq("id", merch.id);
  }

  return NextResponse.json({
    success: true,
    status: "cancelled",
    refundedPoints: refundPoints,
  });
}
