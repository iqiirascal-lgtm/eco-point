import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

/**
 * Authenticates the current request via Supabase server cookies
 * and optionally enforces administrator role authorization.
 */
export async function requireSession(options?: { adminOnly?: boolean }) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 },
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, role, points, full_name")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return {
      errorResponse: NextResponse.json(
        { error: "Profil pengguna tidak ditemukan." },
        { status: 403 },
      ),
    };
  }

  if (options?.adminOnly && profile.role !== "admin") {
    return {
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Khusus administrator." },
        { status: 403 },
      ),
    };
  }

  return { supabase, user, profile };
}
