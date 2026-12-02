import fs from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SAMPLE_UPJ_DROPBOXES, type DropBox } from "@/lib/dropboxes";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "dropboxes.json");

let memoryFallback: DropBox[] | null = null;

function isMissingTableError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  const code = error.code || "";
  const msg = (error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

async function readLocalDropBoxes(): Promise<DropBox[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as DropBox[];
    if (Array.isArray(parsed)) {
      memoryFallback = parsed;
      return parsed;
    }
  } catch {
    // file does not exist yet — start intentionally empty until admin defines real points
  }

  if (memoryFallback !== null) {
    return memoryFallback;
  }

  memoryFallback = [];
  return [];
}

async function writeLocalDropBoxes(items: DropBox[]): Promise<void> {
  memoryFallback = items;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), "utf-8");
  } catch {
    // read-only runtime fallback keeps memoryFallback
  }
}

export async function getDropBoxes(supabase: SupabaseClient): Promise<{
  items: DropBox[];
  source: "supabase" | "local";
  needsTableSetup: boolean;
}> {
  const { data, error } = await supabase
    .from("drop_boxes")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (!error) {
    const rows = (data as DropBox[]) || [];
    return { items: rows, source: "supabase", needsTableSetup: false };
  }

  if (isMissingTableError(error)) {
    const items = await readLocalDropBoxes();
    return { items, source: "local", needsTableSetup: true };
  }

  throw new Error(error.message || "Gagal memuat status drop-box.");
}

export async function createDropBox(
  supabase: SupabaseClient,
  payload: Omit<DropBox, "id" | "updated_at" | "sort_order">,
): Promise<{ item: DropBox; source: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const id = `upj-${Date.now().toString(36)}`;

  const { items, source } = await getDropBoxes(supabase);
  const nextOrder =
    items.reduce((max, b) => Math.max(max, b.sort_order || 0), 0) + 1;

  const newItem: DropBox = {
    id,
    ...payload,
    sort_order: nextOrder,
    updated_at: now,
  };

  if (source === "supabase") {
    const { data, error } = await supabase
      .from("drop_boxes")
      .insert(newItem)
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message || "Gagal menambahkan drop-box.");
    }
    return { item: data as DropBox, source: "supabase" };
  }

  const next = [...items, newItem];
  await writeLocalDropBoxes(next);
  return { item: newItem, source: "local" };
}

export async function updateDropBox(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      DropBox,
      | "name"
      | "location_detail"
      | "accepted_types"
      | "capacity_percent"
      | "status"
      | "operating_hours"
      | "note"
    >
  >,
): Promise<{ item: DropBox; source: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const { items, source } = await getDropBoxes(supabase);

  if (source === "supabase") {
    const { data, error } = await supabase
      .from("drop_boxes")
      .update({ ...updates, updated_at: now })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Drop-box tidak ditemukan.");
    }
    return { item: data as DropBox, source: "supabase" };
  }

  const index = items.findIndex((b) => b.id === id);
  if (index === -1) {
    throw new Error("Drop-box tidak ditemukan.");
  }

  const updated: DropBox = {
    ...items[index],
    ...updates,
    updated_at: now,
  };
  const next = [...items];
  next[index] = updated;
  await writeLocalDropBoxes(next);
  return { item: updated, source: "local" };
}

export async function deleteDropBox(
  supabase: SupabaseClient,
  id: string,
): Promise<{ source: "supabase" | "local" }> {
  const { items, source } = await getDropBoxes(supabase);

  if (source === "supabase") {
    const { error } = await supabase.from("drop_boxes").delete().eq("id", id);
    if (error) {
      throw new Error(error.message || "Gagal menghapus drop-box.");
    }
    return { source: "supabase" };
  }

  const next = items.filter((b) => b.id !== id);
  await writeLocalDropBoxes(next);
  return { source: "local" };
}

export async function seedSampleDropBoxes(
  supabase: SupabaseClient,
): Promise<{ items: DropBox[]; source: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const samples = SAMPLE_UPJ_DROPBOXES.map((item) => ({
    ...item,
    updated_at: now,
  }));
  const { items, source } = await getDropBoxes(supabase);

  if (source === "supabase") {
    const { error } = await supabase
      .from("drop_boxes")
      .upsert(samples, { onConflict: "id" });
    if (error) {
      throw new Error(error.message || "Gagal memuat data simulasi.");
    }
    const refreshed = await getDropBoxes(supabase);
    return { items: refreshed.items, source: "supabase" };
  }

  const existingIds = new Set(items.map((b) => b.id));
  const merged = [...items, ...samples.filter((s) => !existingIds.has(s.id))];
  await writeLocalDropBoxes(merged);
  return { items: merged, source: "local" };
}

export async function clearAllDropBoxes(
  supabase: SupabaseClient,
): Promise<{ source: "supabase" | "local" }> {
  const { source } = await getDropBoxes(supabase);

  if (source === "supabase") {
    const { error } = await supabase
      .from("drop_boxes")
      .delete()
      .neq("id", "");
    if (error) {
      throw new Error(error.message || "Gagal mengosongkan daftar drop-box.");
    }
    return { source: "supabase" };
  }

  await writeLocalDropBoxes([]);
  return { source: "local" };
}
