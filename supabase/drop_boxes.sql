-- Jalankan SQL ini di Supabase SQL Editor untuk sinkronisasi tabel drop_boxes lintas perangkat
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
  WITH CHECK (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));
