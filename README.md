# ECO POINT — UPJ Campus Waste Management

Platform web & PWA bank sampah kampus **Universitas Pembangunan Jaya (UPJ)** yang memungkinkan mahasiswa menyetorkan foto bukti sampah plastik dan kertas, mengumpulkan poin, menyelesaikan misi dan lencana, serta menukarkan poin dengan merchandise eksklusif.

- **Repository**: [github.com/iqiirascal-lgtm/eco-point](https://github.com/iqiirascal-lgtm/eco-point)
- **Live Demo**: [eco-point-two.vercel.app](https://eco-point-two.vercel.app/)

---

## Fitur Utama

### 1. Autentikasi & Keamanan
- **Login & Registrasi** menggunakan Email/Password serta **Google OAuth** melalui Supabase Auth (`/auth`, `/auth/callback`).
- **Lupa & Reset Password** (`resetPasswordForEmail` & `updateUser`) serta tombol tampilkan/sembunyikan password.
- **Proteksi Rute Server-Side** di `src/middleware.ts`:
  - Pengguna yang belum login diarahkan ke `/auth` saat mengakses `/dashboard/*` atau `/admin/*`.
  - Akun non-admin (`role !== "admin"`) otomatis diblokir dari `/admin/*` dan diarahkan ke `/dashboard`.
  - Pengguna yang sudah login diarahkan ke panel masing-masing saat membuka `/auth`.
- **Server-Side API Routes** (`/api/*`) dengan pengecekan sesi cookie Supabase, validasi role admin, dan optimistic locking untuk mencegah double-claim, double-approve, maupun selisih stok/poin.

### 2. Panel Mahasiswa (`/dashboard`)
- **Ringkasan & Gamifikasi**: Total poin, jumlah setoran, status menunggu verifikasi, **LevelCard** (5 level: *Pemula Hijau* hingga *Eco Legend*), **BadgeCollection**, dan **Riwayat Poin** (`point_transactions`) langsung di beranda dashboard.
- **Setor Sampah dengan Kamera & Kompresi Otomatis** (`/dashboard/upload`):
  - Ambil foto langsung lewat **kamera live** (`getUserMedia`, mendukung ganti kamera depan/belakang) atau pilih dari galeri (dengan fallback `capture="environment"`).
  - Kompresi foto otomatis di sisi klien menggunakan `<canvas>` (maks. sisi `1280px`, JPEG) sebelum diunggah ke Supabase Storage bucket `waste-photos`.
- **Tukar Poin & Tiket Klaim** (`/dashboard/merchandise`):
  - Katalog merchandise dengan status stok dan tombol penukaran aman via `POST /api/merchandise/redeem`.
  - Daftar **Tiket Klaim Merchandise** milik mahasiswa lengkap dengan kode klaim unik `ECO-XXXXXXXX` yang dapat disalin untuk pengambilan barang di pos bank sampah.
- **Misi & Tantangan** (`/dashboard/challenges`): Progress misi harian, mingguan, dan spesial dengan klaim reward poin via `POST /api/challenges/claim`.
- **Papan Peringkat** (`/dashboard/leaderboard`): Podium 3 besar dan Top 10 mahasiswa dengan poin tertinggi.
- **Profil Mahasiswa** (`/dashboard/profile`): Edit nama lengkap, NIM, dan nomor telepon/WhatsApp, ringkasan statistik, akses cepat, serta tombol keluar.

### 3. Panel Admin (`/admin`)
- **Dashboard Admin** (`/admin`): Statistik jumlah mahasiswa, setoran menunggu verifikasi, total merchandise, klaim pending, grafik setoran 7 hari terakhir, aktivitas terkini, dan kartu *Aksi Cepat*.
- **Verifikasi Sampah** (`/admin/verifikasi`):
  - Filter tab (`Semua`, `Menunggu`, `Disetujui`, `Ditolak`), pagination, dan modal detail bukti foto.
  - Admin dapat menentukan **jumlah poin fleksibel (`1–500`)** saat menyetujui (otomatis memperbarui saldo poin, lencana, dan progress misi) serta mengisi **alasan penolakan** saat menolak setoran.
- **Kelola Merchandise** (`/admin/merchandise`): Tambah, ubah, hapus, cari, filter status stok (`Aktif` / `Habis`), urutkan produk, dan unggah foto produk ke bucket `merchandise-images`.
- **Riwayat Klaim** (`/admin/klaim`): Pencarian berdasarkan kode klaim `ECO-...`, nama mahasiswa, atau merchandise, filter status, serta aksi tandai **Selesai** atau **Batalkan** (mengembalikan poin dan stok secara otomatis).
- **Kelola Misi** (`/admin/challenges`): Buat misi baru, aktif/nonaktifkan misi, dan hapus misi.
- **Kelola Mahasiswa** (`/admin/mahasiswa`): Daftar mahasiswa dengan pencarian (nama/NIM/email), pengurutan, dan fitur **penyesuaian poin** (`+`/`-`) disertai alasan yang tercatat di riwayat transaksi.
- **Profil Admin** (`/admin/profile`): Ringkasan tugas admin, edit nama/kontak, akses cepat, dan keluar akun.

### 4. Pengalaman Mobile, Notifikasi & PWA
- **Tampilan Responsif Smartphone & Desktop**:
  - **Desktop (`>= 768px`)**: Sidebar penuh dengan navigasi lengkap.
  - **Smartphone (`< 768px`)**: Top bar solid sticky + **Bottom Navigation Bar** 5 menu dengan tombol aksi utama di tengah (*Setor* untuk mahasiswa, *Verifikasi* untuk admin).
- **Notifikasi Lonceng Real-Time** (`NotificationBell`): Ikon lonceng dengan badge jumlah belum dibaca di pojok kanan atas mobile; saat diklik, membuka modal di tengah layar dengan latar belakang penuh yang diburamkan (`backdrop-blur-md`).
- **Toast & Modal Konfirmasi In-App** (`FeedbackProvider`): Menggantikan `alert()` dan `confirm()` bawaan browser agar konsisten di desktop maupun webview smartphone.
- **PWA Ready**: Dilengkapi `src/app/manifest.ts` (`/manifest.webmanifest`), `icon.png`, `favicon.ico`, serta ikon PWA (`public/pwa-192.png` & `public/pwa-512.png`) sehingga dapat di-install (*Add to Home Screen*).

---

## Tech Stack

| Kategori | Teknologi |
| --- | --- |
| Framework | Next.js `16.3.4` (App Router, Turbopack, React Compiler) |
| Library UI | React `19.2.8`, Tailwind CSS `^4` (`@tailwindcss/postcss`), Lucide React `^1.40.0` |
| Bahasa | TypeScript `^5` (`strict: true`) |
| Tipografi | `Bricolage_Grotesque`, `Poppins`, `Outfit` (`next/font/google`) |
| Backend & Auth | Supabase (`@supabase/supabase-js` `^2.115.0`, `@supabase/ssr` `^0.12.5`) |
| Linting | ESLint `^9` (`eslint-config-next`) |

---

## Struktur Proyek

```text
├── public/
│   ├── logo.png
│   ├── pwa-192.png
│   ├── pwa-512.png
│   └── merch/                 # Aset gambar produk merchandise
└── src/
    ├── middleware.ts          # Refresh sesi Supabase & proteksi rute /dashboard, /admin, /auth
    ├── components/
    │   ├── BadgeCollection.tsx
    │   ├── BrandLogo.tsx
    │   ├── FeedbackProvider.tsx
    │   ├── LevelCard.tsx
    │   ├── MerchandiseImage.tsx
    │   ├── MobileNav.tsx
    │   ├── NotificationBell.tsx
    │   └── ProfileView.tsx
    ├── lib/
    │   ├── badges.ts          # Evaluasi & pemberian lencana otomatis
    │   ├── challenges.ts      # Sinkronisasi progress misi & hadiah
    │   ├── claims.ts          # Formatter kode klaim ECO-XXXXXXXX
    │   ├── levels.ts          # Konfigurasi & kalkulasi level poin
    │   ├── server-auth.ts     # Helper verifikasi sesi & role admin di API
    │   ├── supabase.ts        # Supabase browser client
    │   └── supabase-server.ts # Supabase server client (cookies)
    └── app/
        ├── layout.tsx         # Root layout, font global, & FeedbackProvider
        ├── manifest.ts        # PWA manifest (/manifest.webmanifest)
        ├── globals.css        # Tema Tailwind CSS v4 & utility komponen
        ├── page.tsx           # Landing page
        ├── auth/              # Login, register, reset password, OAuth callback, & logout
        ├── dashboard/         # Panel mahasiswa (beranda, upload, merchandise, challenges, leaderboard, history, profile)
        ├── admin/             # Panel admin (overview, verifikasi, merchandise, klaim, challenges, mahasiswa, profile)
        └── api/               # Endpoint server-side mutasi poin, klaim, verifikasi, & penyesuaian saldo
```

---

## Kebutuhan Database & Storage Supabase

Pastikan project Supabase Anda memiliki tabel dan bucket berikut:

- **Tabel**:
  - `users` (`id`, `email`, `full_name`, `nim`, `phone`, `points`, `role`, `created_at`)
  - `waste_submissions` (`id`, `user_id`, `category`, `photo_url`, `status`, `points_earned`, `created_at`)
  - `point_transactions` (`id`, `user_id`, `amount`, `type`, `description`, `created_at`)
  - `merchandise` (`id`, `name`, `description`, `points_required`, `stock`, `image_url`)
  - `redemptions` (`id`, `user_id`, `merchandise_id`, `status`, `created_at`)
  - `challenges` (`id`, `title`, `description`, `challenge_type`, `target_type`, `target_value`, `reward_points`, `is_active`, `created_at`)
  - `user_challenges` (`id`, `user_id`, `challenge_id`, `progress`, `is_completed`, `is_claimed`, `updated_at`)
  - `badges` (`id`, `name`, `description`, `icon`, `criteria_type`, `criteria_value`)
  - `user_badges` (`user_id`, `badge_id`, `earned_at`)
- **Storage Buckets**:
  - `waste-photos` — menyimpan foto bukti setoran sampah mahasiswa.
  - `merchandise-images` — menyimpan foto produk merchandise yang diunggah admin.

---

## Cara Menjalankan di Lokal

1. **Clone repository dan install dependensi**:
   ```bash
   git clone https://github.com/iqiirascal-lgtm/eco-point.git
   cd eco-point
   npm install
   ```

2. **Buat file `.env.local`** di root proyek:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. **Jalankan server development**:
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Skrip yang Tersedia

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan server development Next.js (Turbopack) |
| `npm run build` | Membuat build produksi teroptimasi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Menjalankan pemeriksaan ESLint |

---

## API Routes

| Method & Endpoint | Akses | Fungsi |
| --- | --- | --- |
| `POST /api/merchandise/redeem` | Authenticated | Menukar poin dengan merchandise (lock stok & saldo) |
| `POST /api/challenges/claim` | Authenticated | Mengklaim hadiah poin dari misi yang selesai |
| `POST /api/admin/verifications` | Admin | Menyetujui (poin fleksibel) atau menolak (dengan alasan) setoran |
| `POST /api/admin/claims` | Admin | Menyelesaikan atau membatalkan klaim (refund poin & stok) |
| `POST /api/admin/students/adjust-points` | Admin | Menyesuaikan saldo poin mahasiswa beserta catatan transaksi |
| `POST /auth/logout` | Authenticated | Mengakhiri sesi Supabase dan redirect ke `/` |

---

## Deployment

Proyek ini di-deploy di **Vercel** (`https://eco-point-two.vercel.app/`). Pastikan environment variables `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` sudah dikonfigurasi di pengaturan proyek Vercel serta URL callback OAuth/Reset Password pada Supabase Auth telah disesuaikan dengan domain produksi.
