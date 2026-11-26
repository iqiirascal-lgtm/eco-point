"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { CheckCircle, Clock, XCircle } from "lucide-react";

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

  const supabase = createClient();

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

  const handleComplete = async (id: string) => {
    const { error } = await supabase
      .from("redemptions")
      .update({ status: "completed" })
      .eq("id", id);

    if (error) {
      alert("Gagal update status: " + error.message);
    } else {
      fetchRedemptions();
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm("Yakin ingin membatalkan klaim ini? Poin akan dikembalikan."))
      return;

    const redemption = redemptions.find((r) => r.id === id);
    if (!redemption) return;

    // Update status redemption
    await supabase
      .from("redemptions")
      .update({ status: "cancelled" })
      .eq("id", id);

    // Kembalikan poin ke user
    const { data: user } = await supabase
      .from("users")
      .select("points")
      .eq("id", redemption.user_id)
      .single();

    await supabase
      .from("users")
      .update({
        points:
          (user?.points || 0) + (redemption.merchandise?.points_required || 0),
      })
      .eq("id", redemption.user_id);

    fetchRedemptions();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Riwayat Klaim
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Pantau dan proses penukaran poin mahasiswa.
        </p>
      </div>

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
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Mobile & Tablet Card View */}
          <div className="lg:hidden divide-y divide-lightgray">
            {redemptions.map((redemption) => (
              <div key={redemption.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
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
                      onClick={() => handleComplete(redemption.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-sage text-white rounded-lg px-3 py-2 text-xs font-bold hover:bg-sage-dark transition-colors"
                    >
                      <CheckCircle size={14} /> Selesai
                    </button>
                    <button
                      onClick={() => handleCancel(redemption.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-coral text-white rounded-lg px-3 py-2 text-xs font-bold hover:opacity-90 transition-opacity"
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
                {redemptions.map((redemption) => (
                  <tr key={redemption.id} className="hover:bg-offwhite/50">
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
                            onClick={() => handleComplete(redemption.id)}
                            className="text-sage hover:bg-sage/10 p-2 rounded-lg transition-colors"
                            title="Tandai Selesai"
                          >
                            <CheckCircle size={18} />
                          </button>
                          <button
                            onClick={() => handleCancel(redemption.id)}
                            className="text-coral hover:bg-coral/10 p-2 rounded-lg transition-colors"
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
