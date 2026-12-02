"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MapPin,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Wrench,
  Recycle,
  FileText,
  Info,
  Compass,
} from "lucide-react";
import {
  DROPBOX_STATUS_META,
  type DropBox,
  type DropBoxStatus,
} from "@/lib/dropboxes";

interface DropBoxStatusWidgetProps {
  compact?: boolean;
  selectedCategory?: "plastic" | "paper";
}

function formatRelativeTime(isoDate: string, nowMs: number): string {
  const updatedMs = new Date(isoDate).getTime();
  if (!Number.isFinite(updatedMs) || nowMs <= 0) return "Baru saja";
  const diffMin = Math.max(0, Math.floor((nowMs - updatedMs) / 60000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return new Date(isoDate).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

function StatusIcon({ status }: { status: DropBoxStatus }) {
  switch (status) {
    case "planned":
      return <Clock size={13} className="shrink-0" />;
    case "available":
      return <CheckCircle2 size={13} className="shrink-0" />;
    case "nearly_full":
      return <AlertTriangle size={13} className="shrink-0" />;
    case "full":
      return <XCircle size={13} className="shrink-0" />;
    case "maintenance":
      return <Wrench size={13} className="shrink-0" />;
  }
}

export default function DropBoxStatusWidget({
  compact = false,
  selectedCategory,
}: DropBoxStatusWidgetProps) {
  const [items, setItems] = useState<DropBox[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const loadDropBoxes = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/dropboxes", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Gagal memuat status drop-box.");
      }
      const data = (await res.json()) as { items?: DropBox[] };
      setItems(Array.isArray(data.items) ? data.items : []);
      setNowMs(Date.now());
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat status drop-box.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dropboxes", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat status drop-box.");
        return (await res.json()) as { items?: DropBox[] };
      })
      .then((data) => {
        if (cancelled) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setNowMs(Date.now());
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Gagal memuat status drop-box.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const interval = setInterval(() => {
      void loadDropBoxes(false);
    }, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [loadDropBoxes]);

  const availableCount = items.filter((b) => b.status === "available").length;
  const plannedCount = items.filter((b) => b.status === "planned").length;
  const displayedItems = selectedCategory
    ? items.filter(
        (b) =>
          b.accepted_types.includes(selectedCategory) ||
          b.status === "planned" ||
          b.status !== "full",
      )
    : items;

  const wrapperClass = compact
    ? "bg-white rounded-2xl p-6 shadow-md shadow-sage/10 max-w-3xl mx-auto"
    : "bg-white rounded-2xl p-6 shadow-md shadow-sage/10";

  const subtitle = loading
    ? "Memeriksa status titik bank sampah kampus..."
    : items.length === 0
      ? "Titik bank sampah & drop-box UPJ sedang dalam tahap persiapan."
      : availableCount > 0
        ? `${availableCount} dari ${items.length} titik drop-box siap menerima setoran`
        : plannedCount > 0
          ? `${plannedCount} calon titik drop-box sedang dipersiapkan`
          : `${items.length} titik drop-box terdaftar (belum beroperasi penuh)`;

  return (
    <section
      className={wrapperClass}
      aria-label="Live Status Drop-Box Kampus UPJ"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            {items.length > 0 && availableCount > 0 ? (
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sage opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sage" />
              </span>
            ) : (
              <span
                className="inline-flex h-2.5 w-2.5 rounded-full bg-teal"
                aria-hidden="true"
              />
            )}
            <h3 className="text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              Live Status Drop-Box Kampus UPJ
            </h3>
          </div>
          <p className="text-xs text-darkgray-medium mt-1">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void loadDropBoxes(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sage/20 bg-sage/5 text-xs font-semibold text-sage-dark hover:bg-sage/10 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          <span>{refreshing ? "Memperbarui..." : "Refresh"}</span>
        </button>
      </div>

      {/* Category Tip on Upload Page when locations exist */}
      {selectedCategory && !loading && items.length > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-teal/5 border border-teal/15 px-3.5 py-2.5 text-xs text-teal-dark">
          <Info size={15} className="shrink-0 text-teal" />
          <span>
            Menampilkan kondisi titik drop-box untuk setoran{" "}
            <strong>
              {selectedCategory === "plastic" ? "Plastik" : "Kertas"}
            </strong>{" "}
            sebelum kamu menuju lokasi.
          </span>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="rounded-xl border border-gray-100 p-4 animate-pulse bg-gray-50/70 space-y-3"
            >
              <div className="h-4 w-40 bg-gray-200 rounded" />
              <div className="h-3 w-56 bg-gray-100 rounded" />
              <div className="h-2 w-full bg-gray-200 rounded-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-coral/20 bg-coral/5 p-4 text-sm text-coral flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDropBoxes(true)}
            className="px-3 py-1.5 rounded-lg bg-white border border-coral/30 text-xs font-semibold hover:bg-coral/10 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-sage/30 bg-sage/[0.04] p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center shrink-0">
            <Compass size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-darkgray">
              Titik Bank Sampah &amp; Drop-Box Belum Ditetapkan
            </p>
            <p className="text-xs text-darkgray-medium mt-1 leading-relaxed">
              Lokasi fisik drop-box di kampus UPJ sedang dalam tahap penentuan dan pembangunan. Saat titik resmi dibuka oleh pengelola, ketersediaan dan kapasitasnya akan muncul langsung di sini.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {displayedItems.map((box) => {
            const meta =
              DROPBOX_STATUS_META[box.status] ?? DROPBOX_STATUS_META.available;
            const acceptsSelected = selectedCategory
              ? box.accepted_types.includes(selectedCategory)
              : false;
            const isRecommended =
              acceptsSelected &&
              (box.status === "available" || box.status === "nearly_full");

            return (
              <div
                key={box.id}
                className={`rounded-xl border p-4 transition-all ${
                  isRecommended
                    ? "border-sage/35 bg-sage/[0.03]"
                    : "border-gray-100 bg-gray-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <MapPin size={15} className="text-sage shrink-0" />
                      <h4 className="text-sm font-bold text-darkgray truncate">
                        {box.name}
                      </h4>
                    </div>
                    <p className="text-xs text-darkgray-medium mt-0.5 line-clamp-1">
                      {box.location_detail}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${meta.badgeClass}`}
                  >
                    <StatusIcon status={box.status} />
                    <span>{meta.label}</span>
                  </span>
                </div>

                {/* Capacity Bar or Preparation Info */}
                {box.status === "planned" ? (
                  <div className="mt-3 rounded-lg bg-teal/5 border border-teal/15 px-3 py-2 text-[11px] text-teal-dark">
                    Tahap persiapan — menunggu pemasangan unit drop-box fisik.
                  </div>
                ) : (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-medium text-darkgray-medium">
                        Kapasitas Terisi
                      </span>
                      <span className="font-bold text-darkgray tabular-nums">
                        {box.capacity_percent}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, box.capacity_percent))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Accepted Types & Operating Hours */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {box.accepted_types.includes("plastic") && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          selectedCategory === "plastic"
                            ? "bg-teal text-white"
                            : "bg-teal/10 text-teal-dark"
                        }`}
                      >
                        <Recycle size={11} />
                        Plastik
                      </span>
                    )}
                    {box.accepted_types.includes("paper") && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          selectedCategory === "paper"
                            ? "bg-amber text-white"
                            : "bg-amber-50 text-amber-dark"
                        }`}
                      >
                        <FileText size={11} />
                        Kertas
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-darkgray-medium">
                    <Clock size={11} />
                    <span>{box.operating_hours}</span>
                  </div>
                </div>

                {/* Optional Note + Updated Time */}
                <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-darkgray-medium truncate">
                    {box.note ? box.note : "Kondisi operasional normal"}
                  </span>
                  <span className="text-gray-400 shrink-0 tabular-nums">
                    {formatRelativeTime(box.updated_at, nowMs)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
