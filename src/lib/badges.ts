import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase";

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  criteria_type: "submissions" | "plastic" | "paper" | "points";
  criteria_value: number;
}

export interface UserBadge extends Badge {
  earned_at: string;
}

/**
 * Ambil semua badge yang tersedia di sistem
 */
export async function getAllBadges(
  client?: SupabaseClient,
): Promise<Badge[]> {
  const supabase = client ?? createClient();
  const { data, error } = await supabase
    .from("badges")
    .select("*")
    .order("criteria_value", { ascending: true });

  if (error) {
    console.error("Error fetching badges:", error);
    return [];
  }
  return data || [];
}

/**
 * Ambil badge yang sudah diraih user
 */
export async function getUserBadges(
  userId: string,
  client?: SupabaseClient,
): Promise<UserBadge[]> {
  const supabase = client ?? createClient();
  const { data, error } = await supabase
    .from("user_badges")
    .select(
      `
      earned_at,
      badges (id, name, description, icon, criteria_type, criteria_value)
    `,
    )
    .eq("user_id", userId);

  if (error) {
    console.error("Error fetching user badges:", error);
    return [];
  }

  return (data || []).map((ub) => {
    const row = ub as unknown as {
      earned_at: string;
      badges: Badge;
    };
    return {
      ...row.badges,
      earned_at: row.earned_at,
    };
  });
}

/**
 * Hitung statistik user untuk cek kriteria badge
 */
async function getUserStats(userId: string, client?: SupabaseClient) {
  const supabase = client ?? createClient();

  // Hitung total submission approved
  const { count: totalSubmissions } = await supabase
    .from("waste_submissions")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "approved");

  // Hitung submission plastik approved
  const { count: plasticCount } = await supabase
    .from("waste_submissions")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "approved")
    .eq("category", "plastic");

  // Hitung submission kertas approved
  const { count: paperCount } = await supabase
    .from("waste_submissions")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "approved")
    .eq("category", "paper");

  // Ambil total poin user
  const { data: profile } = await supabase
    .from("users")
    .select("points")
    .eq("id", userId)
    .single();

  return {
    submissions: totalSubmissions || 0,
    plastic: plasticCount || 0,
    paper: paperCount || 0,
    points: profile?.points || 0,
  };
}

/**
 * Cek dan award badge baru yang memenuhi kriteria
 * Dipanggil setelah admin approve submission
 * @returns Array badge baru yang di-award
 */
export async function checkAndAwardBadges(
  userId: string,
  client?: SupabaseClient,
): Promise<Badge[]> {
  const supabase = client ?? createClient();

  const stats = await getUserStats(userId, supabase);
  const allBadges = await getAllBadges(supabase);
  const userBadges = await getUserBadges(userId, supabase);

  // Badge yang sudah dimiliki user
  const ownedBadgeIds = new Set(userBadges.map((b) => b.id));

  // Badge yang baru di-award
  const newBadges: Badge[] = [];

  for (const badge of allBadges) {
    // Skip jika sudah dimiliki
    if (ownedBadgeIds.has(badge.id)) continue;

    // Cek kriteria
    const value = stats[badge.criteria_type];
    if (value < badge.criteria_value) continue;

    // Insert ke user_badges
    const { error } = await supabase.from("user_badges").insert({
      user_id: userId,
      badge_id: badge.id,
    });

    if (!error) {
      newBadges.push(badge);

      // Insert ke point_transactions untuk riwayat (bonus badge)
      await supabase.from("point_transactions").insert({
        user_id: userId,
        amount: 0,
        type: "badge_bonus",
        description: `Meraih badge: ${badge.name}`,
      });
    }
  }

  return newBadges;
}
