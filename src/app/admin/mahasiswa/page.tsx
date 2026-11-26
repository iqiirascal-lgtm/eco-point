"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Search, SlidersHorizontal, Users, X, Coins } from "lucide-react";
import { getCurrentLevel } from "@/lib/levels";
import { useFeedback } from "@/components/FeedbackProvider";

interface StudentRow {
  id: string;
  full_name: string;
  email: string;
  nim: string | null;
  phone: string | null;
  points: number;
  created_at: string;
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"points_desc" | "points_asc" | "name">(
    "points_desc",
  );
  const [selected, setSelected] = useState<StudentRow | null>(null);
  const [delta, setDelta] = useState<number>(10);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const supabase = useMemo(() => createClient(), []);
  const { toast } = useFeedback();

  const loadStudentsData = useCallback(async () => {
    const { data } = await supabase
      .from("users")
      .select("id, full_name, email, nim, phone, points, created_at")
      .eq("role", "student")
      .order("points", { ascending: false });
    return (data as StudentRow[]) || [];
  }, [supabase]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    const data = await loadStudentsData();
    setStudents(data);
    setLoading(false);
  }, [loadStudentsData]);

  useEffect(() => {
    let cancelled = false;
    loadStudentsData().then((data) => {
      if (cancelled) return;
      setStudents(data);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [loadStudentsData]);

  const filtered = students
    .filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.nim || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === "points_desc") return (b.points || 0) - (a.points || 0);
      if (sortBy === "points_asc") return (a.points || 0) - (b.points || 0);
      return (a.full_name || "").localeCompare(b.full_name || "");
    });

  const openAdjustModal = (student: StudentRow) => {
    setSelected(student);
    setDelta(10);
    setReason("");
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/students/adjust-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selected.id,
          delta,
          reason: reason.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Gagal menyesuaikan poin.", "error");
        return;
      }

      toast(`Poin ${selected.full_name} berhasil diperbarui.`, "success");
      setSelected(null);
      setReason("");
      await fetchStudents();
    } catch {
      toast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-darkgray [font-family:var(--font-bricolage)]">
          Kelola Mahasiswa
        </h2>
        <p className="text-sm text-darkgray-medium mt-1">
          Pantau daftar mahasiswa terdaftar dan lakukan penyesuaian poin bila
          diperlukan.
        </p>
      </div>

      {/* Search & Sort */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-darkgray-medium"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIM, atau email..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-lightgray bg-white text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
          />
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {(
            [
              { key: "points_desc", label: "Poin Tertinggi" },
              { key: "points_asc", label: "Poin Terendah" },
              { key: "name", label: "Nama A-Z" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSortBy(item.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                sortBy === item.key
                  ? "bg-[#122b1f] text-white"
                  : "bg-white text-darkgray hover:bg-sage/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-sage border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
          <Users className="mx-auto text-gray-400 mb-3" size={40} />
          <p className="text-sm text-darkgray-medium">
            Tidak ada mahasiswa yang cocok.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Mobile & Tablet Card View */}
          <div className="lg:hidden divide-y divide-lightgray">
            {filtered.map((s) => {
              const level = getCurrentLevel(s.points || 0);
              return (
                <div key={s.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-teal/10 text-teal flex items-center justify-center font-bold text-sm shrink-0">
                        {(s.full_name || "M").charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-darkgray truncate">
                          {s.full_name}
                        </p>
                        <p className="text-[11px] text-darkgray-medium truncate">
                          {s.nim ? `NIM ${s.nim} · ` : ""}
                          {s.email}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-full bg-sage/10 text-sage-dark text-xs font-bold">
                      {s.points || 0} Poin
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-darkgray-medium">
                      Level {level.level} · {level.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAdjustModal(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lightgray/50 hover:bg-lightgray text-xs font-bold text-darkgray transition-colors"
                    >
                      <SlidersHorizontal size={13} /> Sesuaikan Poin
                    </button>
                  </div>
                </div>
              );
            })}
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
                    NIM / Kontak
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Level
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Total Poin
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-bold text-darkgray-medium">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lightgray">
                {filtered.map((s) => {
                  const level = getCurrentLevel(s.points || 0);
                  return (
                    <tr key={s.id} className="hover:bg-offwhite/50">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full bg-teal/10 text-teal flex items-center justify-center font-bold text-xs shrink-0">
                            {(s.full_name || "M").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-darkgray truncate">
                              {s.full_name}
                            </p>
                            <p className="text-xs text-darkgray-medium truncate">
                              {s.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-darkgray-medium">
                        <p>{s.nim ? `NIM ${s.nim}` : "-"}</p>
                        <p className="text-[11px]">{s.phone || "-"}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-darkgray">
                        Level {level.level} · {level.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 text-sm font-bold text-sage">
                          <Coins size={14} /> {s.points || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => openAdjustModal(s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lightgray/50 hover:bg-lightgray text-xs font-bold text-darkgray transition-colors whitespace-nowrap"
                        >
                          <SlidersHorizontal size={13} /> Sesuaikan Poin
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Penyesuaian Poin */}
      {selected && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <form
            onSubmit={handleAdjustSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-darkgray [font-family:var(--font-bricolage)]">
                Penyesuaian Poin
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-lightgray/50 text-darkgray"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-offwhite text-xs">
              <p className="font-bold text-darkgray">{selected.full_name}</p>
              <p className="text-darkgray-medium">
                Saldo saat ini:{" "}
                <span className="font-bold text-sage">
                  {selected.points || 0} Poin
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Perubahan Poin (gunakan minus untuk mengurangi)
              </label>
              <div className="flex gap-2 mb-2">
                {[-10, 10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDelta(preset)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      delta === preset
                        ? "bg-sage text-white"
                        : "bg-offwhite text-darkgray hover:bg-lightgray/60"
                    }`}
                  >
                    {preset > 0 ? `+${preset}` : preset}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={-1000}
                max={1000}
                value={delta}
                onChange={(e) => setDelta(parseInt(e.target.value, 10) || 0)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-lightgray text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-darkgray mb-1.5">
                Alasan Penyesuaian
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                maxLength={160}
                placeholder="Contoh: Bonus lomba kebersihan kampus"
                className="w-full px-3.5 py-2.5 rounded-xl border border-lightgray text-sm focus:border-sage focus:ring-2 focus:ring-sage/20 outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-secondary flex-1 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || delta === 0}
                className="btn-primary flex-1 text-sm disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
