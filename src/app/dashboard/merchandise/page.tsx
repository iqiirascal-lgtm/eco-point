"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Gift, Lock, Coins, Ticket, Copy, Check } from "lucide-react";
import MerchandiseImage from "@/components/MerchandiseImage";
import { useFeedback } from "@/components/FeedbackProvider";
import { formatClaimCode } from "@/lib/claims";

interface Merch {
  id: string;
  name: string;
  description: string | null;
  points_required: number;
  stock: number;
  image_url: string | null;
}

interface Profile {
  id: string;
  full_name: string;
  points: number;
}

interface StudentRedemption {
  id: string;
  status: string;
  created_at: string;
  merchandise: { name: string; points_required: number } | null;
}

export default function MerchandisePage() {
  const [merchList, setMerchList] = useState<Merch[]>([]);
  const [redemptions, setRedemptions] = useState<StudentRedemption[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const supabase = createClient();
  const { toast, confirm } = useFeedback();

  const fetchData = async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, merchRes, redRes] = await Promise.all([
      supabase.from("users").select("*").eq("id", user.id).single(),
      supabase
        .from("merchandise")
        .select("*")
        .order("points_required", { ascending: true }),
      supabase
        .from("redemptions")
        .select("id, status, created_at, merchandise ( name, points_required )")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    setProfile(profileRes.data);
    setMerchList(merchRes.data || []);
    setRedemptions((redRes.data as unknown as StudentRedemption[]) || []);
    setLoading(false);
  };

  const handleCopyCode = async (id: string) => {
    const code = formatClaimCode(id);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard fallback
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleClaim = async (merch: Merch) => {
    if (!profile) return;
    if (profile.points < merch.points_required) {
      toast("Poin Anda tidak cukup untuk menukar merchandise ini.", "error");
      return;
    }
    if (merch.stock <= 0) {
      toast("Stok merchandise ini sedang habis.", "error");
      return;
    }
    const ok = await confirm({
      title: "Tukar Merchandise",
      message: `Tukar ${merch.name} dengan ${merch.points_required} poin?`,
      confirmLabel: "Ya, Tukar",
    });
    if (!ok) return;

    setClaiming(merch.id);
    try {
      const res = await fetch("/api/merchandise/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchandiseId: merch.id }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Gagal menukar merchandise.");
      }

      toast(
        `Berhasil menukar ${merch.name}! Tunjukkan kode klaim ke petugas.`,
        "success",
      );
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast("Gagal menukar: " + msg, "error");
    } finally {
      setClaiming(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Tukar Poin 
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Tukarkan poinmu dengan merchandise eksklusif ECO POINT.
        </p>
      </div>

      {/* Card Poin Anda — pola card Total Poin dashboard */}
      <div className="bg-white rounded-2xl p-4 md:p-6 shadow-md shadow-sage/10 flex items-center gap-3 md:gap-4">
        <div className="w-9 h-9 md:w-11 md:h-11 bg-amber/10 rounded-xl flex items-center justify-center shrink-0">
          <Coins className="text-amber" size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[11px] md:text-xs text-darkgray-medium font-medium">
            Poin Anda
          </h3>
          <p className="text-xl md:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            {profile?.points || 0}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] md:text-xs text-darkgray-medium">
            Tersedia untuk ditukar
          </p>
          <p className="text-sm md:text-base font-bold text-sage">
            {merchList.length} Produk
          </p>
        </div>
      </div>

      {/* Grid: mobile 2 kolom ala marketplace, sm+ tetap seperti semula */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
          {merchList.map((m) => {
            const insufficient = (profile?.points || 0) < m.points_required;
            const outOfStock = m.stock <= 0;

            return (
              <div
                key={m.id}
                className="bg-white rounded-2xl shadow-md shadow-sage/10 overflow-hidden flex flex-col"
              >
                {/* Gambar Produk */}
                <div className="relative bg-[#fbfcfb]">
                  <span className="absolute z-10 top-2 right-2 sm:top-3 sm:right-3 px-2 py-0.5 sm:px-2.5 sm:py-1 bg-white/95 rounded-full text-[9px] sm:text-[10px] font-bold text-darkgray-medium shadow-sm">
                    Stok: {m.stock}
                  </span>
                  <MerchandiseImage src={m.image_url} alt={m.name} />
                </div>

                {/* Isi Card */}
                <div className="p-3 sm:p-5 flex flex-col flex-1">
                  <h3 className="text-xs sm:text-base font-bold text-darkgray line-clamp-2 [font-family:var(--font-bricolage)]">
                    {m.name}
                  </h3>
                  <p className="hidden sm:block text-xs text-darkgray-medium mt-1 mb-4 flex-1 line-clamp-2">
                    {m.description ||
                      "Merchandise eksklusif ramah lingkungan ECO POINT."}
                  </p>

                  <div className="flex items-center justify-between mt-1.5 sm:mt-0 sm:mb-3">
                    <span className="flex items-center gap-1 text-sm sm:text-base font-bold text-sage">
                      <Coins size={13} className="sm:hidden shrink-0" />
                      {m.points_required} Poin
                    </span>
                  </div>

                  <button
                    onClick={() => handleClaim(m)}
                    disabled={insufficient || outOfStock || claiming === m.id}
                    className={`mt-auto w-full py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl flex items-center justify-center gap-1.5 text-[11px] sm:text-sm font-bold [font-family:var(--font-bricolage)] transition-colors ${
                      insufficient || outOfStock
                        ? "bg-lightgray/50 text-darkgray-medium cursor-not-allowed"
                        : "bg-sage text-white hover:bg-sage-dark"
                    }`}
                  >
                    {outOfStock ? (
                      <>
                        <Lock size={14} /> Stok Habis
                      </>
                    ) : insufficient ? (
                      <>
                        <Lock size={14} /> Poin Kurang
                      </>
                    ) : claiming === m.id ? (
                      <div className="w-3 h-3 sm:w-4 sm:h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Gift size={14} />
                        <span className="sm:hidden">Tukar</span>
                        <span className="hidden sm:inline">Tukar Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tiket / Kode Klaim Saya */}
      {!loading && redemptions.length > 0 && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-darkgray [font-family:var(--font-bricolage)] flex items-center gap-2">
                <Ticket size={18} className="text-sage" /> Tiket Klaim Merchandise
              </h3>
              <p className="text-xs text-darkgray-medium mt-0.5">
                Tunjukkan kode klaim ini kepada petugas bank sampah saat pengambilan.
              </p>
            </div>
          </div>

          <div className="divide-y divide-lightgray">
            {redemptions.map((r) => {
              const code = formatClaimCode(r.id);
              return (
                <div
                  key={r.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-darkgray truncate">
                        {r.merchandise?.name || "Merchandise"}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.status === "completed"
                            ? "bg-sage/10 text-sage"
                            : r.status === "cancelled"
                              ? "bg-coral/10 text-coral"
                              : "bg-amber/15 text-amber-700"
                        }`}
                      >
                        {r.status === "completed"
                          ? "Sudah Diambil"
                          : r.status === "cancelled"
                            ? "Dibatalkan"
                            : "Menunggu Konfirmasi"}
                      </span>
                    </div>
                    <p className="text-[11px] text-darkgray-medium mt-0.5">
                      {new Date(r.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {r.merchandise?.points_required || 0} Poin
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(r.id)}
                    className="self-start sm:self-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-offwhite border border-lightgray text-xs font-mono font-bold text-darkgray hover:border-sage transition-colors"
                    title="Salin kode klaim"
                  >
                    <span>{code}</span>
                    {copiedId === r.id ? (
                      <Check size={13} className="text-sage" />
                    ) : (
                      <Copy size={13} className="text-darkgray-medium" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
