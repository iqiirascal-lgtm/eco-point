import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";

export async function POST(request: Request) {
  const session = await requireSession();
  if ("errorResponse" in session) return session.errorResponse;

  const { supabase, user, profile } = session;

  let merchandiseId = "";
  try {
    const body = (await request.json()) as { merchandiseId?: unknown };
    merchandiseId =
      typeof body.merchandiseId === "string" ? body.merchandiseId.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!merchandiseId) {
    return NextResponse.json(
      { error: "ID merchandise wajib diisi." },
      { status: 400 },
    );
  }

  const { data: merch, error: merchError } = await supabase
    .from("merchandise")
    .select("id, name, points_required, stock")
    .eq("id", merchandiseId)
    .single();

  if (merchError || !merch) {
    return NextResponse.json(
      { error: "Merchandise tidak ditemukan." },
      { status: 404 },
    );
  }

  if (merch.stock <= 0) {
    return NextResponse.json(
      { error: "Stok merchandise ini sedang habis." },
      { status: 400 },
    );
  }

  if (profile.points < merch.points_required) {
    return NextResponse.json(
      { error: "Poin Anda tidak cukup untuk menukar merchandise ini." },
      { status: 400 },
    );
  }

  // Optimistic lock: decrement stock only if unchanged and > 0
  const { data: updatedMerch, error: stockError } = await supabase
    .from("merchandise")
    .update({ stock: merch.stock - 1 })
    .eq("id", merch.id)
    .eq("stock", merch.stock)
    .gt("stock", 0)
    .select("id, stock")
    .single();

  if (stockError || !updatedMerch) {
    return NextResponse.json(
      { error: "Stok merchandise baru saja berubah, silakan coba lagi." },
      { status: 409 },
    );
  }

  // Optimistic lock: deduct points only if unchanged and sufficient
  const newPoints = profile.points - merch.points_required;
  const { data: updatedUser, error: userError } = await supabase
    .from("users")
    .update({ points: newPoints })
    .eq("id", user.id)
    .eq("points", profile.points)
    .gte("points", merch.points_required)
    .select("id, points")
    .single();

  if (userError || !updatedUser) {
    // Compensate stock decrement
    await supabase
      .from("merchandise")
      .update({ stock: merch.stock })
      .eq("id", merch.id);

    return NextResponse.json(
      { error: "Saldo poin berubah saat memproses, silakan coba lagi." },
      { status: 409 },
    );
  }

  const { data: redemption, error: redError } = await supabase
    .from("redemptions")
    .insert({
      user_id: user.id,
      merchandise_id: merch.id,
      status: "pending",
    })
    .select("id")
    .single();

  if (redError || !redemption) {
    // Compensate points and stock
    await Promise.all([
      supabase
        .from("users")
        .update({ points: profile.points })
        .eq("id", user.id),
      supabase
        .from("merchandise")
        .update({ stock: merch.stock })
        .eq("id", merch.id),
    ]);

    return NextResponse.json(
      { error: redError?.message || "Gagal mencatat klaim merchandise." },
      { status: 500 },
    );
  }

  await supabase.from("point_transactions").insert({
    user_id: user.id,
    amount: -merch.points_required,
    type: "redemption",
    description: `Tukar merchandise: ${merch.name}`,
  });

  return NextResponse.json({
    success: true,
    merchandiseName: merch.name,
    remainingPoints: newPoints,
  });
}
