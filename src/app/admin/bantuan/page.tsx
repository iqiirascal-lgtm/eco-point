"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LifeBuoy,
  RefreshCw,
  Clock,
  CheckCircle2,
  MessageSquareReply,
  Trash2,
  Copy,
  Database,
  X,
  User,
} from "lucide-react";
import {
  SUPPORT_SETUP_SQL,
  SUPPORT_STATUS_META,
  getCategoryLabel,
  type SupportStatus,
  type SupportTicket,
} from "@/lib/support";
import { useFeedback } from "@/components/FeedbackProvider";

type StatusFilter = "all" | SupportStatus;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminHelpDeskPage() {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [needsTableSetup, setNeedsTableSetup] = useState(false);
  const [source, setSource] = useState<"supabase" | "local">("supabase");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [replyTarget, setReplyTarget] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyStatus, setReplyStatus] = useState<SupportStatus>("resolved");
  const [savingReply, setSavingReply] = useState(false);

  const fetchTickets = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch("/api/admin/support", { cache: "no-store" });
        const data = (await res.json()) as {
          items?: SupportTicket[];
          source?: "supabase" | "local";
          needsTableSetup?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat tiket bantuan.");
        }
        setItems(Array.isArray(data.items) ? data.items : []);
        setSource(data.source === "local" ? "local" : "supabase");
        setNeedsTableSetup(Boolean(data.needsTableSetup));
      } catch (err) {
        toast(
          err instanceof Error ? err.message : "Gagal memuat tiket bantuan.",
          "error",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/support", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: SupportTicket[];
          source?: "supabase" | "local";
          needsTableSetup?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat tiket bantuan.");
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setSource(data.source === "local" ? "local" : "supabase");
        setNeedsTableSetup(Boolean(data.needsTableSetup));
      })
      .catch((err) => {
        if (cancelled) return;
        toast(
          err instanceof Error ? err.message : "Gagal memuat tiket bantuan.",
          "error",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [toast]);

  const openReplyModal = (ticket: SupportTicket) => {
    setReplyTarget(ticket);
    setReplyText(ticket.admin_reply ?? "");
    setReplyStatus(
      ticket.status === "open" ? "resolved" : ticket.status,
    );
  };

  const handleQuickStatus = async (
    ticket: SupportTicket,
    status: SupportStatus,
  ) => {
    setBusyId(ticket.id);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: ticket.id,
          status,
        }),
      });
      const data = (await res.json()) as {
        item?: SupportTicket;
        error?: string;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Gagal mengubah status tiket.");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === ticket.id ? data.item! : row)),
      );
      toast(
        `Status tiket ${ticket.id} diubah ke ${SUPPORT_STATUS_META[status].label}.`,
        "success",
      );
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal mengubah status tiket.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;

    setSavingReply(true);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: replyTarget.id,
          status: replyStatus,
          admin_reply: replyText.trim(),
        }),
      });
      const data = (await res.json()) as {
        item?: SupportTicket;
        error?: string;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Gagal menyimpan balasan.");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === replyTarget.id ? data.item! : row)),
      );
      setReplyTarget(null);
      toast("Balasan dan status tiket berhasil disimpan.", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal menyimpan balasan.",
        "error",
      );
    } finally {
      setSavingReply(false);
    }
  };

  const handleDelete = async (ticket: SupportTicket) => {
    const ok = await confirm({
      title: "Hapus Tiket Bantuan?",
      message: `Tiket ${ticket.id} dari ${ticket.user_name} akan dihapus secara permanen.`,
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      danger: true,
    });
    if (!ok) return;

    setBusyId(ticket.id);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: ticket.id }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus tiket.");
      }
      setItems((prev) => prev.filter((row) => row.id !== ticket.id));
      toast(`Tiket ${ticket.id} berhasil dihapus.`, "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal menghapus tiket.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_SETUP_SQL);
      toast(
        "SQL tabel support_tickets berhasil disalin ke clipboard!",
        "success",
      );
    } catch {
      toast(
        "Gagal menyalin otomatis. Salin dari file supabase/support_tickets.sql.",
        "info",
      );
    }
  };

  const openCount = items.filter((t) => t.status === "open").length;
  const inProgressCount = items.filter(
    (t) => t.status === "in_progress",
  ).length;
  const resolvedCount = items.filter((t) => t.status === "resolved").length;
  const filteredItems =
    filter === "all" ? items : items.filter((t) => t.status === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            Help Desk Mahasiswa
          </h2>
          <p className="text-sm text-darkgray-medium mt-1">
            Pantau laporan kendala mahasiswa, beri balasan resmi, dan tandai selesai.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchTickets(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-darkgray hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Optional Supabase Setup Notice */}
      {needsTableSetup && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Database size={18} className="text-amber-dark shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-darkgray">
                Mode Penyimpanan Lokal Aktif ({source})
              </p>
              <p className="text-xs text-darkgray-medium mt-0.5">
                Tabel <code className="font-mono">public.support_tickets</code> belum dibuat di Supabase. Tiket saat ini disimpan aman secara lokal, atau jalankan SQL di Supabase SQL Editor untuk sinkronisasi cloud.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-dark hover:bg-amber-100/60 transition-colors shrink-0 cursor-pointer"
          >
            <Copy size={14} />
            <span>Salin SQL Setup</span>
          </button>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sage/10 text-sage flex items-center justify-center">
            <LifeBuoy size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Total Tiket</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {items.length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber flex items-center justify-center">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Menunggu</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {openCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center">
            <MessageSquareReply size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Diproses</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {inProgressCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Selesai</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {resolvedCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "all", label: `Semua (${items.length})` },
            { key: "open", label: `Menunggu (${openCount})` },
            { key: "in_progress", label: `Diproses (${inProgressCount})` },
            { key: "resolved", label: `Selesai (${resolvedCount})` },
          ] as Array<{ key: StatusFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filter === tab.key
                ? "bg-sage text-white border-sage shadow-xs"
                : "bg-white text-darkgray border-gray-200 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ticket List */}
      {loading ? (
        <div className="py-12 text-center">
          <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm border border-sage/10">
          <LifeBuoy size={32} className="mx-auto text-sage mb-3" />
          <h3 className="text-base font-bold text-darkgray">
            Belum Ada Tiket di Kategori Ini
          </h3>
          <p className="text-xs text-darkgray-medium mt-1">
            Laporan kendala yang dikirim mahasiswa melalui menu Pusat Bantuan akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((ticket) => {
            const meta =
              SUPPORT_STATUS_META[ticket.status] ?? SUPPORT_STATUS_META.open;
            const isBusy = busyId === ticket.id;

            return (
              <div
                key={ticket.id}
                className="bg-white rounded-2xl p-5 shadow-md shadow-sage/10 border border-gray-100 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-darkgray-medium">
                        {ticket.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-teal/10 text-teal-dark text-[11px] font-semibold">
                        {getCategoryLabel(ticket.category)}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-darkgray mt-1">
                      {ticket.subject}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-darkgray-medium mt-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-darkgray">
                        <User size={12} /> {ticket.user_name}
                      </span>
                      {ticket.user_nim && <span>· NIM {ticket.user_nim}</span>}
                      {ticket.user_email && <span>· {ticket.user_email}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      {ticket.status === "resolved" ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      <span>{meta.label}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => void handleDelete(ticket)}
                      disabled={isBusy}
                      aria-label={`Hapus tiket ${ticket.id}`}
                      className="p-1.5 rounded-lg text-darkgray-medium hover:text-coral hover:bg-coral/10 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-darkgray-medium bg-gray-50 rounded-xl px-4 py-3 whitespace-pre-line">
                  {ticket.message}
                </p>

                {ticket.admin_reply && (
                  <div className="rounded-xl bg-[#eef7f1] border border-sage/20 px-4 py-3 space-y-1">
                    <p className="text-[11px] font-bold text-sage-dark">
                      Balasan Admin:
                    </p>
                    <p className="text-sm text-darkgray whitespace-pre-line">
                      {ticket.admin_reply}
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-gray-400">
                    Masuk: {formatDate(ticket.created_at)}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {ticket.status !== "in_progress" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleQuickStatus(ticket, "in_progress")
                        }
                        className="px-3 py-1.5 rounded-lg border border-teal/25 bg-teal/5 text-teal-dark text-xs font-semibold hover:bg-teal/15 cursor-pointer disabled:opacity-50"
                      >
                        Tandai Diproses
                      </button>
                    )}

                    {ticket.status !== "resolved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleQuickStatus(ticket, "resolved")
                        }
                        className="px-3 py-1.5 rounded-lg border border-sage/25 bg-sage/10 text-sage-dark text-xs font-semibold hover:bg-sage/20 cursor-pointer disabled:opacity-50"
                      >
                        Tandai Selesai
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openReplyModal(ticket)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sage text-white text-xs font-bold hover:bg-sage-dark cursor-pointer disabled:opacity-50"
                    >
                      <MessageSquareReply size={13} />
                      <span>{ticket.admin_reply ? "Edit Balasan" : "Balas"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reply Modal */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
                  Balas Tiket {replyTarget.id}
                </h3>
                <p className="text-xs text-darkgray-medium">
                  Dari {replyTarget.user_name} ·{" "}
                  {getCategoryLabel(replyTarget.category)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-darkgray hover:bg-gray-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl bg-gray-50 p-3 text-xs text-darkgray-medium whitespace-pre-line">
              {replyTarget.message}
            </div>

            <form onSubmit={handleSaveReply} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-darkgray mb-1">
                  Status Tiket
                </label>
                <select
                  value={replyStatus}
                  onChange={(e) =>
                    setReplyStatus(e.target.value as SupportStatus)
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sage/35"
                >
                  <option value="open">Menunggu</option>
                  <option value="in_progress">Diproses</option>
                  <option value="resolved">Selesai</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-darkgray mb-1">
                  Balasan Resmi ke Mahasiswa
                </label>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={1500}
                  placeholder="Tuliskan penjelasan atau solusi untuk mahasiswa..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/35 resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-darkgray hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReply}
                  className="px-5 py-2 rounded-xl bg-sage text-white text-xs font-bold hover:bg-sage-dark cursor-pointer disabled:opacity-60"
                >
                  {savingReply ? "Menyimpan..." : "Kirim Balasan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
