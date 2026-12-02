"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MapPin,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Wrench,
  Copy,
  Database,
  X,
  Recycle,
  FileText,
  Sparkles,
  Compass,
} from "lucide-react";
import {
  DROPBOX_SETUP_SQL,
  DROPBOX_STATUS_META,
  computeStatusFromCapacity,
  type DropBox,
  type DropBoxStatus,
} from "@/lib/dropboxes";
import { useFeedback } from "@/components/FeedbackProvider";

interface FormState {
  name: string;
  location_detail: string;
  operating_hours: string;
  capacity_percent: number;
  status: DropBoxStatus;
  accepted_types: string[];
  note: string;
}

const DEFAULT_CREATE_FORM: FormState = {
  name: "",
  location_detail: "",
  operating_hours: "07:00 - 19:00 WIB",
  capacity_percent: 0,
  status: "planned",
  accepted_types: ["plastic", "paper"],
  note: "",
};

const QUICK_PRESETS: Array<{
  label: string;
  capacity: number;
  status: DropBoxStatus;
  btnClass: string;
}> = [
  {
    label: "Segera Hadir",
    capacity: 0,
    status: "planned",
    btnClass: "bg-teal/10 text-teal-dark border-teal/20 hover:bg-teal/20",
  },
  {
    label: "Kosong (0%)",
    capacity: 0,
    status: "available",
    btnClass: "bg-sage/10 text-sage-dark border-sage/20 hover:bg-sage/20",
  },
  {
    label: "Normal (35%)",
    capacity: 35,
    status: "available",
    btnClass: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
  },
  {
    label: "Hampir Penuh (85%)",
    capacity: 85,
    status: "nearly_full",
    btnClass: "bg-amber-50 text-amber-dark border-amber-200 hover:bg-amber-100",
  },
  {
    label: "Penuh (100%)",
    capacity: 100,
    status: "full",
    btnClass: "bg-coral/10 text-coral border-coral/20 hover:bg-coral/20",
  },
  {
    label: "Perawatan",
    capacity: 0,
    status: "maintenance",
    btnClass: "bg-gray-100 text-darkgray border-gray-200 hover:bg-gray-200",
  },
];

export default function AdminDropBoxPage() {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState<DropBox[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [needsTableSetup, setNeedsTableSetup] = useState(false);
  const [source, setSource] = useState<"supabase" | "local">("supabase");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState<DropBox | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_CREATE_FORM);
  const [savingModal, setSavingModal] = useState(false);

  const fetchDropBoxes = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch("/api/dropboxes", { cache: "no-store" });
        const data = (await res.json()) as {
          items?: DropBox[];
          source?: "supabase" | "local";
          needsTableSetup?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat data drop-box.");
        }
        setItems(Array.isArray(data.items) ? data.items : []);
        setSource(data.source === "local" ? "local" : "supabase");
        setNeedsTableSetup(Boolean(data.needsTableSetup));
      } catch (err) {
        toast(
          err instanceof Error ? err.message : "Gagal memuat data drop-box.",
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
    fetch("/api/dropboxes", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: DropBox[];
          source?: "supabase" | "local";
          needsTableSetup?: boolean;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat data drop-box.");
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
          err instanceof Error ? err.message : "Gagal memuat data drop-box.",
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

  const handleQuickPreset = async (
    box: DropBox,
    preset: (typeof QUICK_PRESETS)[number],
  ) => {
    setBusyId(box.id);
    try {
      const nextCapacity =
        preset.status === "maintenance" ? box.capacity_percent : preset.capacity;
      const res = await fetch("/api/admin/dropboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: box.id,
          capacity_percent: nextCapacity,
          status: preset.status,
        }),
      });
      const data = (await res.json()) as { item?: DropBox; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Gagal memperbarui status drop-box.");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === box.id ? data.item! : row)),
      );
      toast(
        `${box.name} diperbarui ke ${DROPBOX_STATUS_META[preset.status].label}.`,
        "success",
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status drop-box.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedSample = async () => {
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/dropboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_sample" }),
      });
      const data = (await res.json()) as { items?: DropBox[]; error?: string };
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || "Gagal memuat contoh simulasi.");
      }
      setItems(data.items);
      toast(
        "Contoh simulasi ditambahkan. Bisa diedit atau dikosongkan kapan saja.",
        "success",
      );
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal memuat contoh simulasi.",
        "error",
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleClearAll = async () => {
    const ok = await confirm({
      title: "Kosongkan Daftar Drop-Box?",
      message:
        "Semua lokasi drop-box saat ini akan dihapus dan halaman mahasiswa akan kembali menampilkan status tahap persiapan.",
      confirmLabel: "Kosongkan",
      cancelLabel: "Batal",
      danger: true,
    });
    if (!ok) return;

    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/dropboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_all" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengosongkan daftar drop-box.");
      }
      setItems([]);
      toast("Daftar lokasi drop-box dikosongkan.", "success");
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Gagal mengosongkan daftar drop-box.",
        "error",
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const openCreateModal = () => {
    setEditingBox(null);
    setForm(DEFAULT_CREATE_FORM);
    setModalOpen(true);
  };

  const openEditModal = (box: DropBox) => {
    setEditingBox(box);
    setForm({
      name: box.name,
      location_detail: box.location_detail,
      operating_hours: box.operating_hours,
      capacity_percent: box.capacity_percent,
      status: box.status,
      accepted_types:
        box.accepted_types.length > 0 ? box.accepted_types : ["plastic", "paper"],
      note: box.note ?? "",
    });
    setModalOpen(true);
  };

  const toggleAcceptedType = (type: "plastic" | "paper") => {
    setForm((prev) => {
      const exists = prev.accepted_types.includes(type);
      if (exists && prev.accepted_types.length === 1) {
        toast("Minimal satu jenis sampah harus dipilih.", "info");
        return prev;
      }
      return {
        ...prev,
        accepted_types: exists
          ? prev.accepted_types.filter((t) => t !== type)
          : [...prev.accepted_types, type],
      };
    });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location_detail.trim()) {
      toast("Nama titik dan detail lokasi wajib diisi.", "error");
      return;
    }

    setSavingModal(true);
    try {
      const res = await fetch("/api/admin/dropboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingBox
            ? {
                action: "update",
                id: editingBox.id,
                ...form,
              }
            : {
                action: "create",
                ...form,
              },
        ),
      });
      const data = (await res.json()) as { item?: DropBox; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Gagal menyimpan data drop-box.");
      }

      if (editingBox) {
        setItems((prev) =>
          prev.map((row) => (row.id === editingBox.id ? data.item! : row)),
        );
        toast("Lokasi drop-box berhasil diperbarui.", "success");
      } else {
        setItems((prev) => [...prev, data.item!]);
        toast("Lokasi drop-box baru berhasil ditambahkan.", "success");
      }
      setModalOpen(false);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal menyimpan data drop-box.",
        "error",
      );
    } finally {
      setSavingModal(false);
    }
  };

  const handleDelete = async (box: DropBox) => {
    const ok = await confirm({
      title: "Hapus Lokasi Drop-Box?",
      message: `Lokasi "${box.name}" akan dihapus dari daftar titik pengumpulan kampus.`,
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      danger: true,
    });
    if (!ok) return;

    setBusyId(box.id);
    try {
      const res = await fetch("/api/admin/dropboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: box.id }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus lokasi drop-box.");
      }
      setItems((prev) => prev.filter((row) => row.id !== box.id));
      toast(`${box.name} berhasil dihapus.`, "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Gagal menghapus lokasi drop-box.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(DROPBOX_SETUP_SQL);
      toast("SQL tabel drop_boxes berhasil disalin ke clipboard!", "success");
    } catch {
      toast(
        "Gagal menyalin otomatis. Silakan salin dari file supabase/drop_boxes.sql.",
        "info",
      );
    }
  };

  const totalBoxes = items.length;
  const availableCount = items.filter((b) => b.status === "available").length;
  const plannedCount = items.filter((b) => b.status === "planned").length;
  const alertCount = items.filter(
    (b) => b.status === "nearly_full" || b.status === "full",
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
            Live Status Drop-Box Kampus
          </h2>
          <p className="text-sm text-darkgray-medium mt-1">
            Atur calon titik maupun lokasi aktif bank sampah kampus UPJ saat sudah siap dipasang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchDropBoxes(true)}
            disabled={refreshing || bulkBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-darkgray hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearAll()}
              disabled={bulkBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-coral/25 bg-coral/5 text-xs font-semibold text-coral hover:bg-coral/10 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Trash2 size={14} />
              <span>Kosongkan</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage text-white text-xs font-bold hover:bg-sage-dark transition-colors shadow-sm cursor-pointer"
          >
            <Plus size={15} />
            <span>Tambah Lokasi</span>
          </button>
        </div>
      </div>

      {/* Optional Supabase Table Setup Notice */}
      {needsTableSetup && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Database size={18} className="text-amber-dark shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-darkgray">
                Mode Penyimpanan Lokal Aktif ({source})
              </p>
              <p className="text-xs text-darkgray-medium mt-0.5">
                Tabel <code className="font-mono">public.drop_boxes</code> belum ditemukan di Supabase. Fitur tetap berjalan normal menggunakan penyimpanan lokal, atau jalankan SQL di Supabase SQL Editor saat siap sinkronisasi cloud.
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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sage/10 text-sage flex items-center justify-center">
            <MapPin size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Total Titik</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {totalBoxes}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Aktif Tersedia</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {availableCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Segera Hadir</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {plannedCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-sage/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber flex items-center justify-center">
            <AlertTriangle size={20} />
          </div>
          <div>
            <p className="text-xs text-darkgray-medium">Hampir / Penuh</p>
            <p className="text-xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
              {alertCount}
            </p>
          </div>
        </div>
      </div>

      {/* Drop-Box Management Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white rounded-2xl p-5 shadow-sm border border-sage/10 animate-pulse space-y-3"
            >
              <div className="h-5 w-44 bg-gray-200 rounded" />
              <div className="h-3 w-64 bg-gray-100 rounded" />
              <div className="h-2.5 w-full bg-gray-200 rounded-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 sm:p-10 text-center shadow-sm border border-sage/10">
          <div className="w-12 h-12 rounded-2xl bg-teal/10 text-teal flex items-center justify-center mx-auto mb-3">
            <Compass size={26} />
          </div>
          <h3 className="text-base font-bold text-darkgray">
            Belum Ada Titik Bank Sampah / Drop-Box Terdaftar
          </h3>
          <p className="text-xs text-darkgray-medium mt-1.5 mb-5 max-w-lg mx-auto leading-relaxed">
            Saat bank sampah fisik atau titik lokasinya belum ditentukan, mahasiswa akan melihat status{" "}
            <strong>Sedang Dipersiapkan</strong> agar tidak bingung mencari tempat sampah yang belum terpasang. Kamu bisa menambah titik resmi nanti, atau mencoba data simulasi untuk keperluan presentasi.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sage text-white text-xs font-bold hover:bg-sage-dark cursor-pointer"
            >
              <Plus size={14} />
              Tambah Lokasi / Rencana
            </button>
            <button
              type="button"
              onClick={() => void handleSeedSample()}
              disabled={bulkBusy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-teal/25 bg-teal/5 text-teal-dark text-xs font-bold hover:bg-teal/10 cursor-pointer disabled:opacity-60"
            >
              <Sparkles size={14} />
              {bulkBusy ? "Memuat..." : "Muat Contoh Simulasi"}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((box) => {
            const meta =
              DROPBOX_STATUS_META[box.status] ?? DROPBOX_STATUS_META.available;
            const isBusy = busyId === box.id;

            return (
              <div
                key={box.id}
                className="bg-white rounded-2xl p-5 shadow-md shadow-sage/10 border border-gray-100 flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className="text-sage shrink-0" />
                        <h3 className="text-base font-extrabold text-darkgray truncate">
                          {box.name}
                        </h3>
                      </div>
                      <p className="text-xs text-darkgray-medium mt-0.5">
                        {box.location_detail}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {box.status === "planned" && <Clock size={12} />}
                        {box.status === "available" && <CheckCircle2 size={12} />}
                        {box.status === "nearly_full" && (
                          <AlertTriangle size={12} />
                        )}
                        {box.status === "full" && <XCircle size={12} />}
                        {box.status === "maintenance" && <Wrench size={12} />}
                        <span>{meta.label}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => openEditModal(box)}
                        disabled={isBusy}
                        aria-label={`Edit ${box.name}`}
                        className="p-1.5 rounded-lg text-darkgray-medium hover:text-sage hover:bg-sage/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(box)}
                        disabled={isBusy}
                        aria-label={`Hapus ${box.name}`}
                        className="p-1.5 rounded-lg text-darkgray-medium hover:text-coral hover:bg-coral/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Capacity Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-darkgray-medium">
                        {box.status === "planned"
                          ? "Tahap Persiapan Lokasi"
                          : "Kapasitas Saat Ini"}
                      </span>
                      <span className="font-bold text-darkgray tabular-nums">
                        {box.capacity_percent}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, box.capacity_percent))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Metadata Row */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-darkgray-medium">
                    <div className="flex items-center gap-1.5">
                      {box.accepted_types.includes("plastic") && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal/10 text-teal-dark text-[11px] font-semibold">
                          <Recycle size={11} /> Plastik
                        </span>
                      )}
                      {box.accepted_types.includes("paper") && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-dark text-[11px] font-semibold">
                          <FileText size={11} /> Kertas
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Clock size={12} /> {box.operating_hours}
                    </span>
                  </div>

                  {box.note && (
                    <p className="mt-2 text-xs text-darkgray-medium bg-gray-50 rounded-lg px-3 py-2">
                      Catatan: {box.note}
                    </p>
                  )}
                </div>

                {/* 1-Tap Quick Status Updates */}
                <div className="pt-3 border-t border-gray-100">
                  <p className="text-[11px] font-semibold text-darkgray-medium mb-2">
                    Update Cepat 1-Klik:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleQuickPreset(box, preset)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${preset.btnClass}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
                {editingBox
                  ? "Edit Lokasi Drop-Box"
                  : "Tambah Lokasi / Rencana Drop-Box"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-darkgray hover:bg-gray-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-darkgray mb-1">
                  Nama Titik Drop-Box
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Contoh: Lobby Gedung A (atau Pos Sementara)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-darkgray mb-1">
                  Detail Lokasi
                </label>
                <input
                  type="text"
                  required
                  value={form.location_detail}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      location_detail: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Area selasar lantai 1 (Rencana penempatan)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/40"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-darkgray mb-1">
                    Kapasitas Terisi ({form.capacity_percent}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={form.capacity_percent}
                    onChange={(e) => {
                      const nextCap = Number(e.target.value);
                      setForm((prev) => ({
                        ...prev,
                        capacity_percent: nextCap,
                        status: computeStatusFromCapacity(nextCap, prev.status),
                      }));
                    }}
                    className="w-full accent-sage cursor-pointer mt-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-darkgray mb-1">
                    Status Operasional
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as DropBoxStatus,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sage/40"
                  >
                    <option value="planned">Segera Hadir (Rencana)</option>
                    <option value="available">Tersedia (Aktif)</option>
                    <option value="nearly_full">Hampir Penuh</option>
                    <option value="full">Penuh</option>
                    <option value="maintenance">Perawatan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-darkgray mb-1">
                    Jam Operasional
                  </label>
                  <input
                    type="text"
                    value={form.operating_hours}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        operating_hours: e.target.value,
                      }))
                    }
                    placeholder="07:00 - 19:00 WIB"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-darkgray mb-1">
                    Jenis Sampah Diterima
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleAcceptedType("plastic")}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        form.accepted_types.includes("plastic")
                          ? "bg-teal text-white border-teal"
                          : "bg-white text-darkgray border-gray-200"
                      }`}
                    >
                      Plastik
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAcceptedType("paper")}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        form.accepted_types.includes("paper")
                          ? "bg-amber text-white border-amber"
                          : "bg-white text-darkgray border-gray-200"
                      }`}
                    >
                      Kertas
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-darkgray mb-1">
                  Catatan Petugas (Opsional)
                </label>
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, note: e.target.value }))
                  }
                  placeholder="Contoh: Target pemasangan minggu depan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-darkgray hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingModal}
                  className="px-5 py-2 rounded-xl bg-sage text-white text-xs font-bold hover:bg-sage-dark cursor-pointer disabled:opacity-60"
                >
                  {savingModal ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
