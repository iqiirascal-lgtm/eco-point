export type SupportCategory =
  | "verifikasi"
  | "poin_misi"
  | "merchandise"
  | "dropbox"
  | "lainnya";

export type SupportStatus = "open" | "in_progress" | "resolved";

export interface SupportTicket {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_nim: string | null;
  category: SupportCategory;
  subject: string;
  message: string;
  status: SupportStatus;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
}

export const SUPPORT_CATEGORIES: Array<{
  value: SupportCategory;
  label: string;
  hint: string;
}> = [
  {
    value: "verifikasi",
    label: "Verifikasi Setoran",
    hint: "Foto lama pending atau salah kategori",
  },
  {
    value: "poin_misi",
    label: "Poin & Misi",
    hint: "Saldo poin atau progres misi harian/mingguan",
  },
  {
    value: "merchandise",
    label: "Klaim Merchandise",
    hint: "Penukaran reward atau pengambilan barang",
  },
  {
    value: "dropbox",
    label: "Drop-Box Kampus",
    hint: "Titik lokasi, kapasitas penuh, atau kondisi box",
  },
  {
    value: "lainnya",
    label: "Lainnya",
    hint: "Kendala akun atau masukan umum",
  },
];

export const SUPPORT_STATUS_META: Record<
  SupportStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "Menunggu",
    badgeClass: "bg-amber/20 text-amber-800",
  },
  in_progress: {
    label: "Diproses",
    badgeClass: "bg-teal/15 text-teal-dark",
  },
  resolved: {
    label: "Selesai",
    badgeClass: "bg-[#e5f2e9] text-sage-dark",
  },
};

export const SUPPORT_FAQS: Array<{
  id: string;
  category: SupportCategory;
  question: string;
  answer: string;
}> = [
  {
    id: "faq-verifikasi",
    category: "verifikasi",
    question: "Berapa lama foto setoran sampah diverifikasi admin?",
    answer:
      "Admin memverifikasi setoran secara berkala pada hari kerja kampus. Pastikan foto menampilkan botol plastik atau kertas dengan jelas serta tidak buram agar proses persetujuan lebih cepat.",
  },
  {
    id: "faq-poin",
    category: "poin_misi",
    question: "Kenapa poin bonus misi belum masuk otomatis?",
    answer:
      "Progres misi bertambah setelah setoranmu berstatus Disetujui (Approved). Jika bar progres sudah mencapai 100%, buka menu Misi lalu tekan tombol Klaim Reward untuk menambahkan poin ke saldomu.",
  },
  {
    id: "faq-merch",
    category: "merchandise",
    question: "Bagaimana cara mengambil merchandise setelah menukar poin?",
    answer:
      "Setelah menukar poin di menu Tukar Poin, status klaim akan muncul sebagai Menunggu. Tunjukkan halaman Riwayat/Merchandise ke petugas pengelola di kampus UPJ untuk pengambilan barang dan konfirmasi selesai.",
  },
  {
    id: "faq-dropbox",
    category: "dropbox",
    question: "Di mana lokasi titik Drop-Box kampus UPJ?",
    answer:
      "Kamu bisa memantau daftar titik resmi beserta status ketersediaannya langsung dari panel Live Status Drop-Box Kampus UPJ di Dashboard dan halaman Setor Sampah. Jika status masih persiapan, ikuti arahan titik pengumpulan sementara dari admin.",
  },
  {
    id: "faq-kategori",
    category: "verifikasi",
    question: "Bagaimana jika saya salah memilih kategori Plastik atau Kertas saat upload?",
    answer:
      "Kirim laporan singkat lewat form di bawah dengan memilih topik Verifikasi Setoran dan sebutkan waktu upload agar admin dapat membantu memeriksa atau menolaknya supaya kamu bisa mengunggah ulang dengan benar.",
  },
];

export function getCategoryLabel(cat: SupportCategory): string {
  return (
    SUPPORT_CATEGORIES.find((item) => item.value === cat)?.label ?? "Lainnya"
  );
}

export const SUPPORT_SETUP_SQL = `-- Jalankan SQL ini di Supabase SQL Editor untuk sinkronisasi tabel support_tickets lintas perangkat
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  user_nim TEXT,
  category TEXT NOT NULL CHECK (category IN ('verifikasi', 'poin_misi', 'merchandise', 'dropbox', 'lainnya')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_reply TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own support tickets"
  ON public.support_tickets FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own support tickets"
  ON public.support_tickets FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can manage all support tickets"
  ON public.support_tickets FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));`;
