"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Check, X, Clock, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { useFeedback } from "@/components/FeedbackProvider";

interface Submission {
  id: string;
  user_id: string;
  category: string;
  photo_url: string;
  status: string;
  points_earned: number | null;
  created_at: string;
  users: { full_name: string; nim: string | null; email: string } | null;
}

const PAGE_SIZE = 5;

export default function VerifikasiPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filter, setFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("pending");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Submission | null>(null);
  const [awardPoints, setAwardPoints] = useState<number>(10);
  const [rejectTarget, setRejectTarget] = useState<Submission | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const supabase = createClient();
  const { toast } = useFeedback();

  const fetchSubmissions = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("waste_submissions")
      .select("*, users ( full_name, nim, email )")
      .order("created_at", { ascending: false });
    setSubmissions((data as unknown as Submission[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [filter]);

  const counts = {
    all: submissions.length,
    pending: submissions.filter((s) => s.status === "pending").length,
    approved: submissions.filter((s) => s.status === "approved").length,
    rejected: submissions.filter((s) => s.status === "rejected").length,
  };

  const filtered =
    filter === "all"
      ? submissions
      : submissions.filter((s) => s.status === filter);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  /* ===== Logika Approve & Reject via Server API ===== */
  const handleApprove = async (id: string, customPoints = 10) => {
    if (processingId) return;
    setProcessingId(id);
    try {
      const res = await fetch("/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: id,
          action: "approve",
          points: customPoints,
        }),
      });
      const data = (await res.json()) as {
        points?: number;
        newBadges?: string[];
        error?: string;
      };
      if (!res.ok) {
        toast(data.error || "Gagal menyetujui setoran.", "error");
        return;
      }

      const points = data.points || customPoints;
      const newBadges = data.newBadges || [];
      if (newBadges.length > 0) {
        toast(
          `Disetujui! +${points} poin\nBadge baru diraih: ${newBadges.join(", ")}`,
          "success",
        );
      } else {
        toast(`Disetujui! +${points} poin`, "success");
      }
      setDetail(null);
      await fetchSubmissions();
    } catch {
      toast("Terjadi kesalahan jaringan saat menyetujui setoran.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || processingId) return;
    setProcessingId(rejectTarget.id);
    try {
      const res = await fetch("/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: rejectTarget.id,
          action: "reject",
          reason: rejectReason.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Gagal menolak setoran.", "error");
        return;
      }
      toast("Setoran berhasil ditolak.", "info");
      setRejectTarget(null);
      setRejectReason("");
      setDetail(null);
      await fetchSubmissions();
    } catch {
      toast("Terjadi kesalahan jaringan saat menolak setoran.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  const openDetailModal = (sub: Submission) => {
    setAwardPoints(sub.points_earned && sub.points_earned > 0 ? sub.points_earned : 10);
    setDetail(sub);
  };

  const openRejectModal = (sub: Submission) => {
    setRejectReason("");
    setRejectTarget(sub);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    ", " +
    new Date(d).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }) +
    " WIB";

  const tabs = [
    { key: "all", label: "Semua", count: counts.all },
    { key: "pending", label: "Menunggu", count: counts.pending },
    { key: "approved", label: "Disetujui", count: counts.approved },
    { key: "rejected", label: "Ditolak", count: counts.rejected },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Verifikasi Sampah
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Approve atau reject upload sampah dari mahasiswa.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              filter === t.key
                ? "bg-[#122b1f] text-white shadow-sm"
                : "bg-white text-darkgray hover:bg-sage/10 hover:text-sage shadow-sm"
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      ) : paged.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
          <Clock className="mx-auto text-gray-400 mb-3" size={40} />
          <p className="text-sm text-darkgray-medium">
            Tidak ada submission untuk ditampilkan.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Tampilan Kartu untuk Mobile & Tablet (< lg) agar tidak overflow */}
          <div className="lg:hidden divide-y divide-lightgray">
            {paged.map((sub) => (
              <div key={sub.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-teal/10 text-teal flex items-center justify-center font-bold text-sm shrink-0">
                      {(sub.users?.full_name || "U").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-darkgray truncate">
                        {sub.users?.full_name || "Mahasiswa"}
                      </p>
                      <p className="text-[11px] text-darkgray-medium truncate">
                        {sub.users?.nim
                          ? `NIM ${sub.users.nim}`
                          : sub.users?.email}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-sage/10 text-sage-dark text-[11px] font-bold">
                    {sub.status === "approved"
                      ? `+${sub.points_earned || 10} Poin`
                      : "+10 Poin"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {sub.photo_url && (
                    <button
                      type="button"
                      onClick={() => openDetailModal(sub)}
                      className="shrink-0 rounded-lg overflow-hidden border border-lightgray hover:opacity-85 transition-opacity"
                    >
                      <img
                        src={sub.photo_url}
                        alt="Bukti"
                        className="w-16 h-14 object-cover"
                      />
                    </button>
                  )}
                  <div className="text-xs text-darkgray-medium space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          sub.category === "plastic"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-amber/15 text-amber-700"
                        }`}
                      >
                        {sub.category === "plastic" ? "Plastik" : "Kertas"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          sub.status === "approved"
                            ? "bg-sage/10 text-sage"
                            : sub.status === "rejected"
                              ? "bg-coral/10 text-coral"
                              : "bg-amber/10 text-amber"
                        }`}
                      >
                        {sub.status === "approved"
                          ? "Disetujui"
                          : sub.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"}
                      </span>
                    </div>
                    <p>{formatDate(sub.created_at)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {sub.status === "pending" && (
                    <>
                      <button
                        onClick={() => handleApprove(sub.id, 10)}
                        disabled={processingId === sub.id}
                        className="flex-1 min-w-[100px] flex items-center justify-center gap-1.5 bg-sage text-white rounded-lg px-3 py-2 text-xs font-bold hover:bg-sage-dark transition-colors disabled:opacity-50"
                      >
                        <Check size={14} />{" "}
                        {processingId === sub.id ? "Memproses..." : "Setujui"}
                      </button>
                      <button
                        onClick={() => openRejectModal(sub)}
                        disabled={processingId === sub.id}
                        className="flex-1 min-w-[100px] flex items-center justify-center gap-1.5 bg-coral text-white rounded-lg px-3 py-2 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
                      >
                        <X size={14} /> Tolak
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => openDetailModal(sub)}
                    className="flex-1 min-w-[110px] flex items-center justify-center gap-1.5 bg-lightgray/50 text-darkgray rounded-lg px-3 py-2 text-xs font-bold hover:bg-lightgray transition-colors"
                  >
                    <Eye size={14} /> Lihat Detail
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Tampilan Tabel Desktop (lg+) — ringkas dan bebas overflow */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#f2f5f3] border-b border-lightgray">
                <tr>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Mahasiswa
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Jenis
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Bukti
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Tanggal Pengajuan
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Poin
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lightgray">
                {paged.map((sub) => (
                  <tr key={sub.id} className="hover:bg-offwhite/50">
                    {/* Mahasiswa */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-teal/10 text-teal flex items-center justify-center font-bold text-xs shrink-0">
                          {(sub.users?.full_name || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 max-w-[165px] xl:max-w-[220px]">
                          <p className="text-sm font-bold text-darkgray truncate">
                            {sub.users?.full_name || "Mahasiswa"}
                          </p>
                          <p className="text-[11px] text-darkgray-medium truncate">
                            {sub.users?.nim
                              ? `NIM ${sub.users.nim}`
                              : sub.users?.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Jenis */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${
                          sub.category === "plastic"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-amber/15 text-amber-700"
                        }`}
                      >
                        {sub.category === "plastic" ? "Plastik" : "Kertas"}
                      </span>
                    </td>

                    {/* Foto */}
                    <td className="px-4 py-3.5">
                      {sub.photo_url && (
                        <button
                          type="button"
                          onClick={() => openDetailModal(sub)}
                          className="rounded-lg overflow-hidden border border-lightgray hover:opacity-85 transition-opacity block"
                          title="Klik untuk perbesar"
                        >
                          <img
                            src={sub.photo_url}
                            alt="Bukti"
                            className="w-14 h-12 object-cover"
                          />
                        </button>
                      )}
                    </td>

                    {/* Tanggal */}
                    <td className="px-4 py-3.5 text-xs text-darkgray-medium">
                      {formatDate(sub.created_at)}
                    </td>

                    {/* Poin */}
                    <td className="px-4 py-3.5 text-xs font-bold text-sage whitespace-nowrap">
                      {sub.status === "approved"
                        ? `+${sub.points_earned || 10} Poin`
                        : sub.status === "rejected"
                          ? "0 Poin"
                          : "+10 Poin"}
                    </td>

                    {/* Aksi */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1.5 w-[156px]">
                        {sub.status === "pending" && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleApprove(sub.id, 10)}
                              disabled={processingId === sub.id}
                              className="flex-1 flex items-center justify-center gap-1 bg-sage text-white rounded-lg px-2.5 py-1.5 text-xs font-bold hover:bg-sage-dark transition-colors whitespace-nowrap disabled:opacity-50"
                            >
                              <Check size={13} />{" "}
                              {processingId === sub.id ? "..." : "Setujui"}
                            </button>
                            <button
                              onClick={() => openRejectModal(sub)}
                              disabled={processingId === sub.id}
                              className="flex-1 flex items-center justify-center gap-1 bg-coral text-white rounded-lg px-2.5 py-1.5 text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap disabled:opacity-50"
                            >
                              <X size={13} /> Tolak
                            </button>
                          </div>
                        )}
                        <button
                          onClick={() => openDetailModal(sub)}
                          className="flex items-center justify-center gap-1.5 bg-lightgray/50 text-darkgray rounded-lg px-2.5 py-1.5 text-xs font-bold hover:bg-lightgray transition-colors whitespace-nowrap"
                        >
                          <Eye size={13} /> Lihat Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer + Pagination */}
          <div className="px-4 sm:px-6 py-4 border-t border-lightgray flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-darkgray-medium">
              Menampilkan{" "}
              <span className="font-bold text-darkgray">{paged.length}</span>{" "}
              dari{" "}
              <span className="font-bold text-darkgray">{filtered.length}</span>{" "}
              data
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded-lg bg-lightgray/40 text-darkgray disabled:opacity-40 hover:bg-lightgray transition-colors"
              >
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                    page === n
                      ? "bg-[#e5f2e9] text-sage border border-sage/40"
                      : "bg-lightgray/40 text-darkgray hover:bg-lightgray"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-2 rounded-lg bg-lightgray/40 text-darkgray disabled:opacity-40 hover:bg-lightgray transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail */}
      {detail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetail(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-darkgray [font-family:var(--font-bricolage)]">
                Detail Setoran
              </h3>
              <button
                onClick={() => setDetail(null)}
                className="p-2 rounded-lg hover:bg-lightgray/50 text-darkgray"
              >
                <X size={18} />
              </button>
            </div>

            {detail.photo_url && (
              <img
                src={detail.photo_url}
                alt="Bukti"
                className="w-full h-64 object-cover rounded-xl border border-lightgray mb-4"
              />
            )}

            <div className="space-y-2 text-sm">
              <p>
                <span className="text-darkgray-medium">Mahasiswa:</span>{" "}
                <span className="font-bold text-darkgray">
                  {detail.users?.full_name || "-"}
                </span>
              </p>
              <p>
                <span className="text-darkgray-medium">NIM/Email:</span>{" "}
                {detail.users?.nim || detail.users?.email || "-"}
              </p>
              <p>
                <span className="text-darkgray-medium">Jenis:</span>{" "}
                <span className="capitalize">
                  {detail.category === "plastic" ? "Plastik" : "Kertas"}
                </span>
              </p>
              <p>
                <span className="text-darkgray-medium">Tanggal:</span>{" "}
                {formatDate(detail.created_at)}
              </p>
              <p>
                <span className="text-darkgray-medium">Status:</span>{" "}
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    detail.status === "approved"
                      ? "bg-sage/10 text-sage"
                      : detail.status === "rejected"
                        ? "bg-coral/10 text-coral"
                        : "bg-amber/10 text-amber"
                  }`}
                >
                  {detail.status === "approved"
                    ? "Disetujui"
                    : detail.status === "rejected"
                      ? "Ditolak"
                      : "Menunggu"}
                </span>
              </p>
            </div>

            {detail.status === "pending" && (
              <div className="mt-5 pt-4 border-t border-lightgray space-y-3">
                <div>
                  <label className="block text-xs font-bold text-darkgray mb-1.5">
                    Poin yang Diberikan (1 - 500)
                  </label>
                  <div className="flex items-center gap-2">
                    {[10, 15, 20, 30].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAwardPoints(preset)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          awardPoints === preset
                            ? "bg-sage text-white"
                            : "bg-offwhite text-darkgray hover:bg-lightgray/60"
                        }`}
                      >
                        +{preset}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={awardPoints}
                      onChange={(e) =>
                        setAwardPoints(
                          Math.max(1, Math.min(500, parseInt(e.target.value) || 1)),
                        )
                      }
                      className="w-20 px-3 py-1.5 rounded-lg border border-lightgray text-xs font-bold text-darkgray focus:border-sage outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(detail.id, awardPoints)}
                    disabled={processingId === detail.id}
                    className="flex-1 flex items-center justify-center gap-2 bg-sage text-white rounded-xl py-2.5 text-sm font-bold hover:bg-sage-dark disabled:opacity-50"
                  >
                    <Check size={16} />{" "}
                    {processingId === detail.id
                      ? "Memproses..."
                      : `Setujui (+${awardPoints})`}
                  </button>
                  <button
                    onClick={() => openRejectModal(detail)}
                    disabled={processingId === detail.id}
                    className="flex-1 flex items-center justify-center gap-2 bg-coral text-white rounded-xl py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    <X size={16} /> Tolak
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Alasan Penolakan */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleRejectConfirm}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-darkgray [font-family:var(--font-bricolage)]">
                Tolak Setoran
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-lightgray/50 text-darkgray"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-darkgray-medium">
              Setoran dari{" "}
              <span className="font-bold text-darkgray">
                {rejectTarget.users?.full_name || "Mahasiswa"}
              </span>{" "}
              akan ditandai ditolak. Anda bisa menambahkan alasan agar mahasiswa
              mengetahuinya.
            </p>

            <div>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Alasan Penolakan (Opsional)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                maxLength={200}
                placeholder="Contoh: Foto buram atau sampah tidak sesuai kategori."
                className="w-full px-3.5 py-2.5 rounded-xl border border-lightgray text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 outline-none resize-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="btn-secondary flex-1 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={processingId === rejectTarget.id}
                className="flex-1 py-2.5 px-4 rounded-xl bg-coral text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
              >
                {processingId === rejectTarget.id
                  ? "Memproses..."
                  : "Konfirmasi Tolak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
