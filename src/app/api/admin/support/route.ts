import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";
import type { SupportStatus } from "@/lib/support";
import {
  deleteSupportTicket,
  getAllTickets,
  updateSupportTicket,
} from "@/lib/support-store";

const VALID_STATUSES: SupportStatus[] = ["open", "in_progress", "resolved"];

export async function GET() {
  const auth = await requireSession({ adminOnly: true });
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    const data = await getAllTickets(auth.supabase);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to load admin tickets:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar tiket bantuan." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireSession({ adminOnly: true });
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  const action = typeof body.action === "string" ? body.action : "update";
  const id = typeof body.id === "string" ? body.id.trim() : "";

  if (!id) {
    return NextResponse.json(
      { error: "ID tiket wajib disertakan." },
      { status: 400 },
    );
  }

  try {
    if (action === "delete") {
      const result = await deleteSupportTicket(auth.supabase, id);
      return NextResponse.json(result);
    }

    if (action === "update") {
      const updates: {
        status?: SupportStatus;
        admin_reply?: string | null;
      } = {};

      if (typeof body.status === "string") {
        if (!VALID_STATUSES.includes(body.status as SupportStatus)) {
          return NextResponse.json(
            { error: "Status tiket tidak valid." },
            { status: 400 },
          );
        }
        updates.status = body.status as SupportStatus;
      }

      if (body.admin_reply !== undefined) {
        const replyText =
          typeof body.admin_reply === "string" ? body.admin_reply.trim() : "";
        updates.admin_reply = replyText ? replyText.slice(0, 1500) : null;
      }

      const result = await updateSupportTicket(auth.supabase, id, updates);
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: "Aksi tidak dikenali." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Admin support ticket error:", error);
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui tiket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
