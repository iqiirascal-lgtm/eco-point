"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Phone,
  NotebookPen,
  Calendar,
  ShieldCheck,
  Save,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Gift,
  ClipboardList,
  CheckCircle,
  Award,
  Coins,
  Recycle,
  Users,
  HelpCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { getCurrentLevel } from "@/lib/levels";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  nim: string | null;
  phone: string | null;
  points: number;
  role: string;
  created_at: string;
}

interface ProfileViewProps {
  panelRole: "student" | "admin";
}

export default function ProfileView({ panelRole }: ProfileViewProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [nim, setNim] = useState("");
  const [phone, setPhone] = useState("");
  const [stats, setStats] = useState({
    primary: 0,
    secondary: 0,
    tertiary: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const supabase = createClient();
  const router = useRouter();
  const isAdmin = panelRole === "admin";

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/auth");
        return;
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .single();

      if (userRow) {
        const p = userRow as UserProfile;
        setProfile(p);
        setFullName(p.full_name || "");
        setNim(p.nim || "");
        setPhone(p.phone || "");
      }

      if (isAdmin) {
        const [studentsRes, pendingSubRes, pendingClaimRes] = await Promise.all(
          [
            supabase
              .from("users")
              .select("*", { count: "exact", head: true })
              .eq("role", "student"),
            supabase
              .from("waste_submissions")
              .select("*", { count: "exact", head: true })
              .eq("status", "pending"),
            supabase
              .from("redemptions")
              .select("*", { count: "exact", head: true })
              .eq("status", "pending"),
          ],
        );

        setStats({
          primary: studentsRes.count || 0,
          secondary: pendingSubRes.count || 0,
          tertiary: pendingClaimRes.count || 0,
        });
      } else {
        const [approvedSubRes, badgesRes] = await Promise.all([
          supabase
            .from("waste_submissions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("status", "approved"),
          supabase
            .from("user_badges")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id),
        ]);

        setStats({
          primary: (userRow as UserProfile | null)?.points || 0,
          secondary: approvedSubRes.count || 0,
          tertiary: badgesRes.count || 0,
        });
      }

      setLoading(false);
    };

    loadProfile();
  }, [isAdmin, router, supabase]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setSaving(true);
    setFeedback(null);

    const payload: {
      full_name: string;
      phone: string | null;
      nim?: string | null;
    } = {
      full_name: fullName.trim() || profile.full_name,
      phone: phone.trim() || null,
    };

    if (!isAdmin) {
      payload.nim = nim.trim() || null;
    }

    const { error } = await supabase
      .from("users")
      .update(payload)
      .eq("id", profile.id);

    if (error) {
      setFeedback({
        type: "error",
        text: "Gagal menyimpan profil: " + error.message,
      });
    } else {
      setProfile({ ...profile, ...payload });
      setFeedback({
        type: "success",
        text: "Informasi profil berhasil diperbarui.",
      });
    }

    setSaving(false);
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } catch {
      // tetap arahkan keluar jika terjadi kendala jaringan
    }
    router.push("/");
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    );
  }

  const level = getCurrentLevel(profile?.points || 0);
  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Profil Saya
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          {isAdmin
            ? "Kelola informasi akun administrator ECO POINT."
            : "Kelola informasi akun dan lihat ringkasan kontribusimu."}
        </p>
      </div>

      {/* Kartu Identitas */}
      <div
        className={`rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10 flex flex-col sm:flex-row sm:items-center gap-4 ${
          isAdmin ? "bg-[#122b1f] text-white" : "bg-white text-darkgray"
        }`}
      >
        <div
          className={`w-16 h-16 rounded-2xl flex items-center justify-center font-extrabold text-2xl shrink-0 [font-family:var(--font-bricolage)] ${
            isAdmin ? "bg-white/15 text-white" : "bg-sage/15 text-sage-dark"
          }`}
        >
          {(profile?.full_name || "U").charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg sm:text-xl font-extrabold truncate [font-family:var(--font-bricolage)]">
              {profile?.full_name || (isAdmin ? "Admin" : "Mahasiswa")}
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                isAdmin
                  ? "bg-sage/30 text-white"
                  : "bg-sage/15 text-sage-dark"
              }`}
            >
              <ShieldCheck size={12} />
              {isAdmin ? "Administrator" : "Mahasiswa UPJ"}
            </span>
          </div>
          <p
            className={`text-xs mt-1 truncate ${
              isAdmin ? "text-white/75" : "text-darkgray-medium"
            }`}
          >
            {profile?.email}
          </p>
          {!isAdmin && (
            <p className="text-xs font-semibold text-sage mt-1.5">
              Level {level.level} · {level.name}
            </p>
          )}
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm text-center">
          <div className="w-8 h-8 rounded-xl bg-sage/10 text-sage flex items-center justify-center mx-auto mb-1.5">
            {isAdmin ? <Users size={16} /> : <Coins size={16} />}
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            {stats.primary}
          </p>
          <p className="text-[11px] text-darkgray-medium">
            {isAdmin ? "Mahasiswa" : "Total Poin"}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm text-center">
          <div className="w-8 h-8 rounded-xl bg-amber/15 text-amber-700 flex items-center justify-center mx-auto mb-1.5">
            <Recycle size={16} />
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            {stats.secondary}
          </p>
          <p className="text-[11px] text-darkgray-medium">
            {isAdmin ? "Perlu Verifikasi" : "Disetujui"}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm text-center">
          <div className="w-8 h-8 rounded-xl bg-teal/10 text-teal flex items-center justify-center mx-auto mb-1.5">
            {isAdmin ? <ClipboardList size={16} /> : <Award size={16} />}
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            {stats.tertiary}
          </p>
          <p className="text-[11px] text-darkgray-medium">
            {isAdmin ? "Klaim Pending" : "Lencana"}
          </p>
        </div>
      </div>

      {/* Akses Cepat */}
      <div className="grid grid-cols-2 gap-3">
        {isAdmin ? (
          <>
            <Link
              href="/admin/klaim"
              className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-amber/15 text-amber-700 flex items-center justify-center shrink-0">
                <ClipboardList size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-darkgray truncate">
                  Riwayat Klaim
                </p>
                <p className="text-[11px] text-darkgray-medium truncate">
                  Proses penukaran
                </p>
              </div>
            </Link>
            <Link
              href="/admin/verifikasi"
              className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-sage/15 text-sage flex items-center justify-center shrink-0">
                <CheckCircle size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-darkgray truncate">
                  Verifikasi
                </p>
                <p className="text-[11px] text-darkgray-medium truncate">
                  Cek setoran masuk
                </p>
              </div>
            </Link>
          </>
        ) : (
          <>
            <Link
              href="/dashboard/leaderboard"
              className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-amber/15 text-amber-700 flex items-center justify-center shrink-0">
                <Trophy size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-darkgray truncate">
                  Papan Peringkat
                </p>
                <p className="text-[11px] text-darkgray-medium truncate">
                  Lihat posisimu
                </p>
              </div>
            </Link>
            <Link
              href="/dashboard/merchandise"
              className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-sage/15 text-sage flex items-center justify-center shrink-0">
                <Gift size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-darkgray truncate">
                  Tukar Poin
                </p>
                <p className="text-[11px] text-darkgray-medium truncate">
                  Lihat merchandise
                </p>
              </div>
            </Link>
          </>
        )}

        <Link
          href={isAdmin ? "/admin/bantuan" : "/dashboard/bantuan"}
          className="col-span-2 bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 border border-teal/15"
        >
          <div className="w-9 h-9 rounded-xl bg-teal/10 text-teal flex items-center justify-center shrink-0">
            <HelpCircle size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-darkgray truncate">
              {isAdmin ? "Help Desk Mahasiswa" : "Pusat Bantuan & FAQ"}
            </p>
            <p className="text-[11px] text-darkgray-medium truncate">
              {isAdmin
                ? "Kelola & balas tiket kendala mahasiswa"
                : "Lihat FAQ atau kirim laporan kendala ke admin"}
            </p>
          </div>
        </Link>
      </div>

      {/* Form Edit Profil */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10">
        <h3 className="text-base sm:text-lg font-bold text-darkgray mb-4 [font-family:var(--font-bricolage)]">
          Informasi Akun
        </h3>

        {feedback && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-4 text-xs sm:text-sm font-medium ${
              feedback.type === "success"
                ? "bg-sage/10 text-sage-dark border border-sage/30"
                : "bg-coral/10 text-coral border border-coral/30"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-darkgray mb-1.5">
              Nama Lengkap
            </label>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
              />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
                placeholder="Nama lengkap"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {!isAdmin && (
              <div>
                <label className="block text-xs font-medium text-darkgray mb-1.5">
                  NIM
                </label>
                <div className="relative">
                  <NotebookPen
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
                  />
                  <input
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
                    placeholder="Nomor Induk Mahasiswa"
                  />
                </div>
              </div>
            )}

            <div className={isAdmin ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Nomor Telepon / WhatsApp
              </label>
              <div className="relative">
                <Phone
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
                  placeholder="08xxxxxxxxxx"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Email Akun
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
                />
                <input
                  type="email"
                  value={profile?.email || ""}
                  disabled
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray bg-offwhite text-sm text-darkgray-medium cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Bergabung Sejak
              </label>
              <div className="relative">
                <Calendar
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
                />
                <input
                  type="text"
                  value={joinDate}
                  disabled
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray bg-offwhite text-sm text-darkgray-medium cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2 text-sm [font-family:var(--font-bricolage)] font-bold"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save size={16} /> Simpan Perubahan
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="py-2.5 px-5 rounded-xl border border-coral/30 bg-coral/10 text-coral hover:bg-coral/20 transition-colors flex items-center justify-center gap-2 text-sm font-bold [font-family:var(--font-bricolage)]"
            >
              <LogOut size={16} />
              <span>{signingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
