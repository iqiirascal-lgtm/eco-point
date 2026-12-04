import fs from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  SupportCategory,
  SupportStatus,
  SupportTicket,
} from "@/lib/support";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "support-tickets.json");

let memoryFallback: SupportTicket[] | null = null;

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

async function readLocalTickets(): Promise<SupportTicket[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as SupportTicket[];
    if (Array.isArray(parsed)) {
      memoryFallback = parsed;
      return parsed;
    }
  } catch {
    // file does not exist yet
  }

  if (memoryFallback !== null) {
    return memoryFallback;
  }

  memoryFallback = [];
  return [];
}

async function writeLocalTickets(items: SupportTicket[]): Promise<void> {
  memoryFallback = items;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), "utf-8");
  } catch {
    // read-only runtime keeps memoryFallback
  }
}

export async function getAllTickets(supabase: SupabaseClient): Promise<{
  items: SupportTicket[];
  source: "supabase" | "local";
  needsTableSetup: boolean;
}> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false });

  if (!error) {
    return {
      items: (data as SupportTicket[]) || [],
      source: "supabase",
      needsTableSetup: false,
    };
  }

  if (isMissingTableError(error)) {
    const localItems = await readLocalTickets();
    const sorted = [...localItems].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    return { items: sorted, source: "local", needsTableSetup: true };
  }

  throw new Error(error.message || "Gagal memuat tiket bantuan.");
}

export async function getStudentTickets(
  supabase: SupabaseClient,
  userId: string,
): Promise<{
  items: SupportTicket[];
  source: "supabase" | "local";
  needsTableSetup: boolean;
}> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!error) {
    return {
      items: (data as SupportTicket[]) || [],
      source: "supabase",
      needsTableSetup: false,
    };
  }

  if (isMissingTableError(error)) {
    const localItems = await readLocalTickets();
    const mine = localItems
      .filter((t) => t.user_id === userId)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    return { items: mine, source: "local", needsTableSetup: true };
  }

  throw new Error(error.message || "Gagal memuat riwayat bantuan.");
}

export async function createSupportTicket(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    user_name: string;
    user_email: string;
    user_nim: string | null;
    category: SupportCategory;
    subject: string;
    message: string;
  },
): Promise<{ item: SupportTicket; source: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const id = `TKT-${Date.now().toString(36).toUpperCase()}`;

  const newTicket: SupportTicket = {
    id,
    user_id: payload.user_id,
    user_name: payload.user_name,
    user_email: payload.user_email,
    user_nim: payload.user_nim,
    category: payload.category,
    subject: payload.subject,
    message: payload.message,
    status: "open",
    admin_reply: null,
    replied_at: null,
    created_at: now,
    updated_at: now,
  };

  const check = await getStudentTickets(supabase, payload.user_id);

  if (check.source === "supabase") {
    const { data, error } = await supabase
      .from("support_tickets")
      .insert(newTicket)
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message || "Gagal mengirim tiket bantuan.");
    }
    return { item: data as SupportTicket, source: "supabase" };
  }

  const allLocal = await readLocalTickets();
  await writeLocalTickets([newTicket, ...allLocal]);
  return { item: newTicket, source: "local" };
}

export async function updateSupportTicket(
  supabase: SupabaseClient,
  id: string,
  updates: {
    status?: SupportStatus;
    admin_reply?: string | null;
  },
): Promise<{ item: SupportTicket; source: "supabase" | "local" }> {
  const now = new Date().toISOString();
  const { items, source } = await getAllTickets(supabase);

  const patch: Record<string, unknown> = {
    updated_at: now,
  };
  if (updates.status !== undefined) {
    patch.status = updates.status;
  }
  if (updates.admin_reply !== undefined) {
    patch.admin_reply = updates.admin_reply;
    if (updates.admin_reply) {
      patch.replied_at = now;
    }
  }

  if (source === "supabase") {
    const { data, error } = await supabase
      .from("support_tickets")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Tiket bantuan tidak ditemukan.");
    }
    return { item: data as SupportTicket, source: "supabase" };
  }

  const index = items.findIndex((t) => t.id === id);
  if (index === -1) {
    throw new Error("Tiket bantuan tidak ditemukan.");
  }

  const updated: SupportTicket = {
    ...items[index],
    ...(updates.status !== undefined ? { status: updates.status } : {}),
    ...(updates.admin_reply !== undefined
      ? {
          admin_reply: updates.admin_reply,
          replied_at: updates.admin_reply ? now : items[index].replied_at,
        }
      : {}),
    updated_at: now,
  };

  const next = [...items];
  next[index] = updated;
  await writeLocalTickets(next);
  return { item: updated, source: "local" };
}

export async function deleteSupportTicket(
  supabase: SupabaseClient,
  id: string,
): Promise<{ source: "supabase" | "local" }> {
  const { items, source } = await getAllTickets(supabase);

  if (source === "supabase") {
    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", id);
    if (error) {
      throw new Error(error.message || "Gagal menghapus tiket.");
    }
    return { source: "supabase" };
  }

  const next = items.filter((t) => t.id !== id);
  await writeLocalTickets(next);
  return { source: "local" };
}
