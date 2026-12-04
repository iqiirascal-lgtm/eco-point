"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Bell,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Gift,
  Award,
  AlertTriangle,
  CheckCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase";

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  href: string;
  kind: "success" | "warning" | "error" | "info";
}

interface NotificationBellProps {
  role: "student" | "admin";
  variant?: "light" | "dark";
}

function formatTimeAgo(dateStr: string, nowMs: number) {
  const diff = Math.max(0, nowMs - new Date(dateStr).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Baru saja";
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

const KIND_STYLES: Record<
  NotificationItem["kind"],
  { bg: string; icon: React.ReactNode }
> = {
  success: {
    bg: "bg-sage/15 text-sage-dark",
    icon: <CheckCircle2 size={16} />,
  },
  warning: {
    bg: "bg-amber/15 text-amber-700",
    icon: <Clock size={16} />,
  },
  error: {
    bg: "bg-coral/15 text-coral",
    icon: <XCircle size={16} />,
  },
  info: {
    bg: "bg-teal/15 text-teal",
    icon: <Award size={16} />,
  },
};

export default function NotificationBell({
  role,
  variant = "light",
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [lastSeenAt, setLastSeenAt] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(0);

  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const dark = variant === "dark";

  const storageKey = userId ? `ecoloop_notif_seen_${role}_${userId}` : null;

  const fetchNotificationsData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const savedSeen = Number(
      localStorage.getItem(`ecoloop_notif_seen_${role}_${user.id}`) || "0",
    );
    const currentMs = Date.now();
    const collected: NotificationItem[] = [];

    if (role === "admin") {
      const [
        pendingSubsRes,
        pendingClaimsRes,
        lowStockRes,
        dropBoxRes,
        supportRes,
      ] = await Promise.all([
        supabase
          .from("waste_submissions")
          .select("id, category, created_at, users ( full_name )")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("redemptions")
          .select("id, created_at, users ( full_name ), merchandise ( name )")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("merchandise")
          .select("id, name, stock")
          .lte("stock", 5)
          .order("stock", { ascending: true })
          .limit(4),
        fetch("/api/dropboxes", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .catch(() => ({ items: [] })),
        fetch("/api/admin/support", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .catch(() => ({ items: [] })),
      ]);

      for (const sub of pendingSubsRes.data || []) {
        const row = sub as unknown as {
          id: string;
          category: string;
          created_at: string;
          users: { full_name: string } | null;
        };
        const jenis = row.category === "plastic" ? "Plastik" : "Kertas";
        collected.push({
          id: `sub-${row.id}`,
          title: "Setoran Menunggu Verifikasi",
          description: `${row.users?.full_name || "Mahasiswa"} mengirim foto sampah ${jenis}.`,
          createdAt: row.created_at,
          href: "/admin/verifikasi",
          kind: "warning",
        });
      }

      for (const claim of pendingClaimsRes.data || []) {
        const row = claim as unknown as {
          id: string;
          created_at: string;
          users: { full_name: string } | null;
          merchandise: { name: string } | null;
        };
        collected.push({
          id: `claim-${row.id}`,
          title: "Klaim Merchandise Baru",
          description: `${row.users?.full_name || "Mahasiswa"} menukar ${row.merchandise?.name || "merchandise"}.`,
          createdAt: row.created_at,
          href: "/admin/klaim",
          kind: "info",
        });
      }

      for (const merch of lowStockRes.data || []) {
        collected.push({
          id: `stock-${merch.id}`,
          title: merch.stock === 0 ? "Stok Merchandise Habis" : "Stok Menipis",
          description: `${merch.name} tersisa ${merch.stock} unit.`,
          createdAt: new Date(currentMs).toISOString(),
          href: "/admin/merchandise",
          kind: merch.stock === 0 ? "error" : "warning",
        });
      }

      const dropBoxItems = Array.isArray(dropBoxRes?.items)
        ? (dropBoxRes.items as Array<{
            id: string;
            name: string;
            status: string;
            capacity_percent: number;
            updated_at: string;
          }>)
        : [];
      for (const box of dropBoxItems) {
        if (box.status === "full" || box.status === "nearly_full") {
          collected.push({
            id: `dropbox-${box.id}-${box.status}`,
            title:
              box.status === "full"
                ? "Drop-Box Kampus Penuh"
                : "Drop-Box Hampir Penuh",
            description: `${box.name} terisi ${box.capacity_percent}%. Segera jadwalkan pengosongan.`,
            createdAt: box.updated_at || new Date(currentMs).toISOString(),
            href: "/admin/dropbox",
            kind: box.status === "full" ? "error" : "warning",
          });
        }
      }

      const supportItems = Array.isArray(supportRes?.items)
        ? (supportRes.items as Array<{
            id: string;
            user_name: string;
            subject: string;
            status: string;
            created_at: string;
          }>)
        : [];
      for (const ticket of supportItems) {
        if (ticket.status === "open" || ticket.status === "in_progress") {
          collected.push({
            id: `support-admin-${ticket.id}-${ticket.status}`,
            title:
              ticket.status === "open"
                ? "Tiket Help Desk Baru"
                : "Tiket Sedang Diproses",
            description: `${ticket.user_name}: ${ticket.subject}`,
            createdAt: ticket.created_at,
            href: "/admin/bantuan",
            kind: ticket.status === "open" ? "warning" : "info",
          });
        }
      }
    } else {
      const [subsRes, claimsRes, bonusRes, studentSupportRes] =
        await Promise.all([
          supabase
            .from("waste_submissions")
            .select("id, category, status, points_earned, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(6),
          supabase
            .from("redemptions")
            .select("id, status, created_at, merchandise ( name )")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5),
          supabase
            .from("point_transactions")
            .select("id, amount, type, description, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(8),
          fetch("/api/support", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : { items: [] }))
            .catch(() => ({ items: [] })),
        ]);

      for (const sub of subsRes.data || []) {
        const jenis = sub.category === "plastic" ? "Plastik" : "Kertas";
        if (sub.status === "approved") {
          collected.push({
            id: `sub-${sub.id}`,
            title: "Setoran Disetujui",
            description: `Setoran ${jenis} Anda disetujui (+${sub.points_earned || 10} Poin).`,
            createdAt: sub.created_at,
            href: "/dashboard",
            kind: "success",
          });
        } else if (sub.status === "rejected") {
          collected.push({
            id: `sub-${sub.id}`,
            title: "Setoran Ditolak",
            description: `Setoran ${jenis} Anda belum memenuhi syarat.`,
            createdAt: sub.created_at,
            href: "/dashboard",
            kind: "error",
          });
        } else {
          collected.push({
            id: `sub-${sub.id}`,
            title: "Setoran Diproses",
            description: `Setoran ${jenis} Anda sedang menunggu verifikasi admin.`,
            createdAt: sub.created_at,
            href: "/dashboard",
            kind: "warning",
          });
        }
      }

      for (const claim of claimsRes.data || []) {
        const row = claim as unknown as {
          id: string;
          status: string;
          created_at: string;
          merchandise: { name: string } | null;
        };
        const merchName = row.merchandise?.name || "merchandise";
        collected.push({
          id: `claim-${row.id}`,
          title:
            row.status === "completed"
              ? "Klaim Merchandise Selesai"
              : row.status === "cancelled"
                ? "Klaim Dibatalkan"
                : "Klaim Menunggu Konfirmasi",
          description:
            row.status === "completed"
              ? `Penukaran ${merchName} telah dikonfirmasi admin.`
              : row.status === "cancelled"
                ? `Penukaran ${merchName} dibatalkan dan poin dikembalikan.`
                : `Penukaran ${merchName} sedang menunggu konfirmasi.`,
          createdAt: row.created_at,
          href: "/dashboard/merchandise",
          kind:
            row.status === "completed"
              ? "success"
              : row.status === "cancelled"
                ? "error"
                : "info",
        });
      }

      for (const tx of bonusRes.data || []) {
        if (tx.type === "submission" && tx.amount === 0) {
          collected.push({
            id: `tx-${tx.id}`,
            title: "Catatan Penolakan",
            description:
              tx.description || "Setoran Anda belum memenuhi syarat.",
            createdAt: tx.created_at,
            href: "/dashboard",
            kind: "error",
          });
          continue;
        }
        if (tx.type === "admin_adjust") {
          collected.push({
            id: `tx-${tx.id}`,
            title: "Penyesuaian Poin Admin",
            description:
              tx.description ||
              `Saldo poin disesuaikan (${tx.amount >= 0 ? `+${tx.amount}` : tx.amount} Poin).`,
            createdAt: tx.created_at,
            href: "/dashboard",
            kind: tx.amount >= 0 ? "info" : "warning",
          });
          continue;
        }
        if (tx.type === "challenge" || tx.type === "badge_bonus") {
          collected.push({
            id: `tx-${tx.id}`,
            title:
              tx.type === "badge_bonus"
                ? "Lencana Baru Diraih"
                : "Misi Selesai",
            description:
              tx.description ||
              (tx.amount > 0
                ? `Anda mendapatkan +${tx.amount} poin bonus.`
                : "Pencapaian baru tercatat."),
            createdAt: tx.created_at,
            href:
              tx.type === "challenge" ? "/dashboard/challenges" : "/dashboard",
            kind: "info",
          });
        }
      }

      const myTickets = Array.isArray(studentSupportRes?.items)
        ? (studentSupportRes.items as Array<{
            id: string;
            subject: string;
            status: string;
            admin_reply: string | null;
            replied_at: string | null;
            updated_at: string;
          }>)
        : [];
      for (const ticket of myTickets) {
        if (ticket.admin_reply || ticket.status !== "open") {
          collected.push({
            id: `support-user-${ticket.id}-${ticket.status}-${ticket.replied_at || ""}`,
            title:
              ticket.status === "resolved"
                ? "Laporan Bantuan Selesai"
                : "Pembaruan Tiket Bantuan",
            description: ticket.admin_reply
              ? `Balasan admin: ${ticket.admin_reply}`
              : `Status tiket "${ticket.subject}" sedang diproses admin.`,
            createdAt: ticket.replied_at || ticket.updated_at,
            href: "/dashboard/bantuan",
            kind: ticket.status === "resolved" ? "success" : "info",
          });
        }
      }
    }

    collected.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return {
      userId: user.id,
      savedSeen,
      currentMs,
      items: collected.slice(0, 12),
    };
  }, [role, supabase]);

  useEffect(() => {
    let cancelled = false;
    fetchNotificationsData().then((res) => {
      if (!res || cancelled) return;
      setUserId(res.userId);
      setLastSeenAt(res.savedSeen);
      setNowMs(res.currentMs);
      setItems(res.items);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchNotificationsData]);

  const markAllRead = useCallback(() => {
    const now = new Date().getTime();
    setLastSeenAt(now);
    setNowMs(now);
    if (storageKey) {
      localStorage.setItem(storageKey, String(now));
    }
  }, [storageKey]);

  const unreadCount = items.filter((item) => {
    if (role === "admin" && item.kind === "warning") return true;
    return new Date(item.createdAt).getTime() > lastSeenAt;
  }).length;

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const res = await fetchNotificationsData();
      if (res) {
        setUserId(res.userId);
        setLastSeenAt(res.savedSeen);
        setNowMs(res.currentMs);
        setItems(res.items);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = (href: string) => {
    markAllRead();
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Buka notifikasi"
        className={`relative p-2 rounded-xl transition-colors ${
          dark
            ? "text-white hover:bg-white/10"
            : "text-darkgray hover:bg-sage/10"
        }`}
      >
        <Bell size={22} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Notifikasi"
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[78vh] flex flex-col overflow-hidden border border-lightgray/60"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Modal */}
              <div className="px-5 py-4 border-b border-lightgray flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sage/15 text-sage-dark flex items-center justify-center">
                    <Bell size={17} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
                      Notifikasi
                    </h3>
                    <p className="text-[11px] text-darkgray-medium">
                      {unreadCount > 0
                        ? `${unreadCount} pemberitahuan belum dibaca`
                        : "Semua pemberitahuan sudah dibaca"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {items.length > 0 && unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-sage hover:bg-sage/10 transition-colors"
                    >
                      <CheckCheck size={14} /> Tandai dibaca
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup notifikasi"
                    className="p-1.5 rounded-lg text-darkgray-medium hover:bg-lightgray/50 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Daftar Notifikasi */}
              <div className="flex-1 overflow-y-auto divide-y divide-lightgray">
                {loading ? (
                  <div className="py-12 text-center">
                    <div className="w-7 h-7 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : items.length === 0 ? (
                  <div className="py-12 px-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-sage/10 text-sage flex items-center justify-center mx-auto mb-3">
                      {role === "admin" ? (
                        <AlertTriangle size={22} />
                      ) : (
                        <Gift size={22} />
                      )}
                    </div>
                    <p className="text-sm font-bold text-darkgray">
                      Belum ada notifikasi
                    </p>
                    <p className="text-xs text-darkgray-medium mt-1">
                      Aktivitas terbaru akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  items.map((item) => {
                    const style = KIND_STYLES[item.kind];
                    const isUnread =
                      (role === "admin" && item.kind === "warning") ||
                      new Date(item.createdAt).getTime() > lastSeenAt;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemClick(item.href)}
                        className={`w-full text-left px-5 py-3.5 flex items-start gap-3 hover:bg-offwhite transition-colors ${
                          isUnread ? "bg-[#f6fbf7]" : "bg-white"
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.bg}`}
                        >
                          {style.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-darkgray truncate">
                              {item.title}
                            </p>
                            <span className="text-[10px] text-darkgray-medium shrink-0">
                              {formatTimeAgo(item.createdAt, nowMs)}
                            </span>
                          </div>
                          <p className="text-xs text-darkgray-medium mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-sage shrink-0 mt-2" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
