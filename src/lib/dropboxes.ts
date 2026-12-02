export type DropBoxStatus =
  | "planned"
  | "available"
  | "nearly_full"
  | "full"
  | "maintenance";

export interface DropBox {
  id: string;
  name: string;
  location_detail: string;
  accepted_types: string[];
  capacity_percent: number;
  status: DropBoxStatus;
  operating_hours: string;
  note: string | null;
  sort_order: number;
  updated_at: string;
}

export const DROPBOX_STATUS_META: Record<
  DropBoxStatus,
  {
    label: string;
    badgeClass: string;
    barClass: string;
    dotClass: string;
  }
> = {
  planned: {
    label: "Segera Hadir",
    badgeClass: "bg-teal/15 text-teal-dark",
    barClass: "bg-teal",
    dotClass: "bg-teal",
  },
  available: {
    label: "Tersedia",
    badgeClass: "bg-[#e5f2e9] text-sage-dark",
    barClass: "bg-sage",
    dotClass: "bg-sage",
  },
  nearly_full: {
    label: "Hampir Penuh",
    badgeClass: "bg-amber/20 text-amber-800",
    barClass: "bg-amber",
    dotClass: "bg-amber",
  },
  full: {
    label: "Penuh",
    badgeClass: "bg-coral/15 text-coral",
    barClass: "bg-coral",
    dotClass: "bg-coral",
  },
  maintenance: {
    label: "Perawatan",
    badgeClass: "bg-lightgray text-darkgray-medium",
    barClass: "bg-gray-400",
    dotClass: "bg-gray-400",
  },
};

export const SAMPLE_UPJ_DROPBOXES: DropBox[] = [
  {
    id: "sample-upj-gedung-a",
    name: "Calon Titik 1 · Lobi Utama",
    location_detail: "Contoh titik rencana — dapat diubah atau dihapus kapan saja",
    accepted_types: ["plastic", "paper"],
    capacity_percent: 0,
    status: "planned",
    operating_hours: "07.00 – 20.00 WIB",
    note: "Simulasi calon lokasi drop-box tahap persiapan.",
    sort_order: 1,
    updated_at: new Date().toISOString(),
  },
  {
    id: "sample-upj-kantin",
    name: "Calon Titik 2 · Area Kantin",
    location_detail: "Contoh titik aktif — simulasi kapasitas hampir penuh",
    accepted_types: ["plastic"],
    capacity_percent: 82,
    status: "nearly_full",
    operating_hours: "07.00 – 19.00 WIB",
    note: "Contoh simulasi tempat sampah plastik hampir penuh.",
    sort_order: 2,
    updated_at: new Date().toISOString(),
  },
];

export function computeStatusFromCapacity(
  percent: number,
  currentStatus?: DropBoxStatus,
): DropBoxStatus {
  if (currentStatus === "maintenance") return "maintenance";
  if (currentStatus === "planned" && percent === 0) return "planned";
  if (percent >= 95) return "full";
  if (percent >= 75) return "nearly_full";
  return "available";
}

export const DROPBOX_SETUP_SQL = `-- Jalankan SQL ini di Supabase SQL Editor untuk sinkronisasi tabel drop_boxes lintas perangkat
CREATE TABLE IF NOT EXISTS public.drop_boxes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location_detail TEXT NOT NULL,
  accepted_types TEXT[] NOT NULL DEFAULT ARRAY['plastic', 'paper'],
  capacity_percent INTEGER NOT NULL DEFAULT 0 CHECK (capacity_percent >= 0 AND capacity_percent <= 100),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'available', 'nearly_full', 'full', 'maintenance')),
  operating_hours TEXT NOT NULL DEFAULT '07.00 - 20.00 WIB',
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.drop_boxes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view drop boxes"
  ON public.drop_boxes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage drop boxes"
  ON public.drop_boxes FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));`;
