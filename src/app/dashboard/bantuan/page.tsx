"use client";

import { useCallback, useEffect, useState } from "react";
import {
  HelpCircle,
  ChevronDown,
  Send,
  MessageSquare,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_FAQS,
  SUPPORT_STATUS_META,
  getCategoryLabel,
  type SupportCategory,
  type SupportTicket,
} from "@/lib/support";
import { useFeedback } from "@/components/FeedbackProvider";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function StudentHelpPage() {
  const { toast } = useFeedback();
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    SUPPORT_FAQS[0]?.id ?? null,
  );
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [category, setCategory] = useState<SupportCategory>("verifikasi");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch("/api/support", { cache: "no-store" });
        const data = (await res.json()) as {
          items?: SupportTicket[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat riwayat bantuan.");
        }
        setTickets(Array.isArray(data.items) ? data.items : []);
      } catch (err) {
        toast(
          err instanceof Error
            ? err.message
            : "Gagal memuat riwayat bantuan.",
          "error",
        );
      } finally {
        setLoadingTickets(false);
        setRefreshing(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/support", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: SupportTicket[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat riwayat bantuan.");
        }
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setTickets(Array.isArray(data.items) ? data.items : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast(
            err instanceof Error
              ? err.message
              : "Gagal memuat riwayat bantuan.",
            "error",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTickets(false);
      });

    return () => {
      cancelled = true;
    };
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 8) {
      toast(
        "Tuliskan kendalamu minimal 8 karakter agar mudah ditindaklanjuti admin.",
        "error",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subject: subject.trim(),
          message: trimmedMsg,
        }),
      });
      const data = (await res.json()) as {
        item?: SupportTicket;
        error?: string;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Gagal mengirim laporan bantuan.");
      }

      setTickets((prev) => [data.item!, ...prev]);
      setSubject("");
      setMessage("");
      toast(
        "Laporan terkirim! Admin akan segera memeriksa dan membalas tiketmu.",
        "success",
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Gagal mengirim laporan bantuan.",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header (auto-styled white inside Split Forest Header) */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Pusat Bantuan
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Temukan jawaban cepat di FAQ atau kirim laporan kendala langsung ke admin.
        </p>
      </div>

      {/* Bagian 1: FAQ Cepat */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-sage/10 text-sage flex items-center justify-center shrink-0">
            <HelpCircle size={19} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              Pertanyaan Umum (FAQ)
            </h3>
            <p className="text-xs text-darkgray-medium">
              Klik pertanyaan untuk melihat jawaban cepat.
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
          {SUPPORT_FAQS.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id} className="bg-white">
                <button
                  type="button"
                  onClick={() =>
                    setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                  }
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-gray-50/80 transition-colors cursor-pointer"
                >
                  <span className="text-xs sm:text-sm font-semibold text-darkgray">
                    {faq.question}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-darkgray-medium shrink-0 transition-transform ${
                      isOpen ? "rotate-180 text-sage" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-0.5 text-xs sm:text-sm text-darkgray-medium leading-relaxed bg-sage/[0.03]">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bagian 2: Form Kirim Laporan (2 Langkah Mudah) */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-teal/10 text-teal flex items-center justify-center shrink-0">
            <MessageSquare size={19} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              Butuh Bantuan Lebih Lanjut?
            </h3>
            <p className="text-xs text-darkgray-medium">
              Pilih topik dan tuliskan kendalamu—identitas akun terisi otomatis.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Step 1: Pilih Topik */}
          <div>
            <label className="block text-xs font-bold text-darkgray mb-2">
              1. Pilih Topik Masalah
            </label>
            <div className="flex flex-wrap gap-2">
              {SUPPORT_CATEGORIES.map((item) => {
                const active = category === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCategory(item.value)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-sage text-white border-sage shadow-xs"
                        : "bg-gray-50 text-darkgray border-gray-200 hover:bg-sage/5"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-darkgray-medium mt-1.5">
              {SUPPORT_CATEGORIES.find((c) => c.value === category)?.hint}
            </p>
          </div>

          {/* Step 2: Ringkasan (Opsional) + Pesan */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-darkgray mb-1">
                Ringkasan Singkat (Opsional)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder={`Contoh: Kendala ${getCategoryLabel(category)}`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/35"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-darkgray mb-1">
                2. Ceritakan Kendala Kamu
              </label>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1500}
                placeholder="Contoh: Saya sudah setor foto botol plastik kemarin sore, namun statusnya masih pending..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/35 resize-y"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sage text-white text-sm font-bold hover:bg-sage-dark transition-colors shadow-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
            <span>{submitting ? "Mengirim..." : "Kirim Laporan"}</span>
          </button>
        </form>
      </section>

      {/* Bagian 3: Riwayat Tiket Saya */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-md shadow-sage/10">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              Riwayat Laporan Saya
            </h3>
            <p className="text-xs text-darkgray-medium">
              Pantau status penanganan dan balasan resmi dari admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadTickets(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sage/20 bg-sage/5 text-xs font-semibold text-sage-dark hover:bg-sage/10 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>

        {loadingTickets ? (
          <div className="py-8 text-center">
            <div className="w-7 h-7 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-xs sm:text-sm text-darkgray-medium">
            Belum ada laporan bantuan yang pernah dikirim. Jika ada kendala, gunakan form di atas ya.
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => {
              const meta =
                SUPPORT_STATUS_META[t.status] ?? SUPPORT_STATUS_META.open;
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-gray-100 bg-gray-50/40 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-darkgray-medium">
                          {t.id}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-teal/10 text-teal-dark text-[11px] font-semibold">
                          {getCategoryLabel(t.category)}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-darkgray mt-1">
                        {t.subject}
                      </h4>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${meta.badgeClass}`}
                    >
                      {t.status === "resolved" ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      <span>{meta.label}</span>
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-darkgray-medium leading-relaxed whitespace-pre-line">
                    {t.message}
                  </p>

                  {t.admin_reply && (
                    <div className="rounded-xl bg-[#eef7f1] border border-sage/20 p-3 space-y-1">
                      <p className="text-[11px] font-bold text-sage-dark">
                        Balasan Admin:
                      </p>
                      <p className="text-xs sm:text-sm text-darkgray whitespace-pre-line">
                        {t.admin_reply}
                      </p>
                    </div>
                  )}

                  <p className="text-[11px] text-gray-400">
                    Dikirim: {formatDate(t.created_at)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
