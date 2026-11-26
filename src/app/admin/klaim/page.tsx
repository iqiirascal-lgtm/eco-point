"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { CheckCircle, Clock, XCircle, Search, Ticket } from "lucide-react";
import { formatClaimCode } from "@/lib/claims";
import { useFeedback } from "@/components/FeedbackProvider";

interface Redemption {
  id: string;
  user_id: string;
  merchandise_id: string;
  status: string;
  created_at: string;
  users?: {
    full_name: string;
    email: string;
  };
  merchandise?: {
    name: string;
    points_required: number;
  };
}

export default function KlaimPage() {
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "completed" | "cancelled"
  >("all");

  const supabase = createClient();
  const { toast, confirm } = useFeedback();

  const fetchRedemptions = async () => {
    const { data, error } = await supabase
      .from("redemptions")
      .select("*, users(full_name, email), merchandise(name, points_required)")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
    } else {
      setRedemptions(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRedemptions();
  }, []);

  const handleClaimAction = async (
    id: string,
    action: "complete" | "cancel",
  ) => {
    if (processingId) return;
    if (action === "cancel") {
      const ok = await confirm({
        title: "Batalkan Klaim",
        message:
          "Yakin ingin membatalkan klaim ini? Poin dan stok merchandise akan dikembalikan.",
        confirmLabel: "Ya, Batalkan",
        danger: true,
      });
      if (!ok) return;
    }

    setProcessingId(id);
    try {
      const res = await fetch("/api/admin/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redemptionId: id, action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Gagal memperbarui status klaim.", "error");
        return;
      }
      toast(
        action === "complete"
          ? "Klaim berhasil ditandai selesai."
          : "Klaim dibatalkan; poin dan stok dikembalikan.",
        action === "complete" ? "success" : "info",
      );
      await fetchRedemptions();
    } catch {
      toast("Terjadi kesalahan jaringan saat memproses klaim.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = redemptions.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const code = formatClaimCode(r.id).toLowerCase();
    return (
      code.includes(q) ||
      (r.users?.full_name || "").toLowerCase().includes(q) ||
      (r.users?.email || "").toLowerCase().includes(q) ||
      (r.merchandise?.name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Riwayat Klaim
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Pantau dan proses penukaran poin mahasiswa menggunakan kode klaim.
        </p>
      </div>

      {/* Filter & Cari Kode Klaim */}
      {!loading && redemptions.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode ECO-... atau nama..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-lightgray bg-white text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: "Semua" },
                { key: "pending", label: "Pending" },
                { key: "completed", label: "Selesai" },
                { key: "cancelled", label: "Dibatalkan" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  statusFilter === tab.key
                    ? "bg-[#122b1f] text-white"
                    : "bg-white text-darkgray hover:bg-sage/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      ) : redemptions.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
          <Clock className="mx-auto text-gray-400 mb-4" size={44} />
          <p className="text-sm text-darkgray-medium">
            Belum ada riwayat klaim.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
          <p className="text-sm text-darkgray-medium">
            Tidak ada klaim yang cocok dengan filter atau pencarian.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Mobile & Tablet Card View */}
          <div className="lg:hidden divide-y divide-lightgray">
            {filtered.map((redemption) => (
              <div key={redemption.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-offwhite border border-lightgray text-[11px] font-mono font-bold text-darkgray mb-1">
                      <Ticket size={11} className="text-sage" />
                      {formatClaimCode(redemption.id)}
                    </span>
                    <p className="text-sm font-bold text-darkgray truncate">
                      {redemption.users?.full_name || "Mahasiswa"}
                    </p>
                    <p className="text-xs text-darkgray-medium truncate">
                      {redemption.users?.email}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${
                      redemption.status === "completed"
                        ? "bg-sage/10 text-sage"
                        : redemption.status === "cancelled"
                          ? "bg-coral/10 text-coral"
                          : "bg-amber/10 text-amber"
                    }`}
                  >
                    {redemption.status === "completed"
                      ? "Selesai"
                      : redemption.status === "cancelled"
                        ? "Dibatalkan"
                        : "Pending"}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-darkgray">
                      {redemption.merchandise?.name}
                    </p>
                    <p className="text-sage font-medium">
                      {redemption.merchandise?.points_required} Poin
                    </p>
                  </div>
                  <span className="text-darkgray-medium">
                    {new Date(redemption.created_at).toLocaleDateString("id-ID")}
                  </span>
                </div>

                {redemption.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleClaimAction(redemption.id, "complete")}
                      disabled={processingId === redemption.id}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-sage text-white rounded-lg px-3 py-2 text-xs font-bold hover:bg-sage-dark transition-colors disabled:opacity-50"
                    >
                      <CheckCircle size={14} />{" "}
                      {processingId === redemption.id ? "..." : "Selesai"}
                    </button>
                    <button
                      onClick={() => handleClaimAction(redemption.id, "cancel")}
                      disabled={processingId === redemption.id}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-coral text-white rounded-lg px-3 py-2 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      <XCircle size={14} /> Batalkan
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#f2f5f3] border-b border-lightgray">
                <tr>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Kode Klaim
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Mahasiswa
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Merchandise
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Tanggal
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Status
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lightgray">
                {filtered.map((redemption) => (
                  <tr key={redemption.id} className="hover:bg-offwhite/50">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-offwhite border border-lightgray text-xs font-mono font-bold text-darkgray">
                        <Ticket size={12} className="text-sage" />
                        {formatClaimCode(redemption.id)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-bold text-darkgray">
                        {redemption.users?.full_name}
                      </p>
                      <p className="text-xs text-darkgray-medium">
                        {redemption.users?.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-bold text-darkgray">
                        {redemption.merchandise?.name}
                      </p>
                      <p className="text-xs font-medium text-sage">
                        {redemption.merchandise?.points_required} Poin
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-darkgray-medium whitespace-nowrap">
                      {new Date(redemption.created_at).toLocaleDateString(
                        "id-ID",
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          redemption.status === "completed"
                            ? "bg-sage/10 text-sage"
                            : redemption.status === "cancelled"
                              ? "bg-coral/10 text-coral"
                              : "bg-amber/10 text-amber"
                        }`}
                      >
                        {redemption.status === "completed"
                          ? "Selesai"
                          : redemption.status === "cancelled"
                            ? "Dibatalkan"
                            : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {redemption.status === "pending" && (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() =>
                              handleClaimAction(redemption.id, "complete")
                            }
                            disabled={processingId === redemption.id}
                            className="text-sage hover:bg-sage/10 p-2 rounded-lg transition-colors disabled:opacity-40"
                            title="Tandai Selesai"
                          >
                            <CheckCircle size={18} />
                          </button>
                          <button
                            onClick={() =>
                              handleClaimAction(redemption.id, "cancel")
                            }
                            disabled={processingId === redemption.id}
                            className="text-coral hover:bg-coral/10 p-2 rounded-lg transition-colors disabled:opacity-40"
                            title="Batalkan"
                          >
                            <XCircle size={18} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
