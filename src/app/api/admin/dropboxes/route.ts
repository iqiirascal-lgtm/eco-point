import { NextResponse } from "next/server";
import { requireSession } from "@/lib/server-auth";
import {
  computeStatusFromCapacity,
  type DropBoxStatus,
} from "@/lib/dropboxes";
import {
  clearAllDropBoxes,
  createDropBox,
  deleteDropBox,
  seedSampleDropBoxes,
  updateDropBox,
} from "@/lib/dropbox-store";

const VALID_STATUSES: DropBoxStatus[] = [
  "planned",
  "available",
  "nearly_full",
  "full",
  "maintenance",
];
const VALID_TYPES = new Set(["plastic", "paper"]);

function normalizeAcceptedTypes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ["plastic", "paper"];
  const filtered = raw.filter(
    (item): item is string => typeof item === "string" && VALID_TYPES.has(item),
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ["plastic", "paper"];
}

function normalizeCapacity(raw: unknown): number | null {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeStatus(raw: unknown, capacity: number): DropBoxStatus {
  if (typeof raw === "string" && VALID_STATUSES.includes(raw as DropBoxStatus)) {
    return raw as DropBoxStatus;
  }
  return computeStatusFromCapacity(capacity);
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

  try {
    if (action === "create") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const locationDetail =
        typeof body.location_detail === "string"
          ? body.location_detail.trim()
          : "";
      const operatingHours =
        typeof body.operating_hours === "string" && body.operating_hours.trim()
          ? body.operating_hours.trim()
          : "07:00 - 19:00 WIB";
      const capacity = normalizeCapacity(body.capacity_percent) ?? 0;
      const status = normalizeStatus(body.status, capacity);
      const acceptedTypes = normalizeAcceptedTypes(body.accepted_types);
      const note =
        typeof body.note === "string" && body.note.trim()
          ? body.note.trim()
          : null;

      if (!name || !locationDetail) {
        return NextResponse.json(
          { error: "Nama dan detail lokasi drop-box wajib diisi." },
          { status: 400 },
        );
      }

      const result = await createDropBox(auth.supabase, {
        name,
        location_detail: locationDetail,
        accepted_types: acceptedTypes,
        capacity_percent: capacity,
        status,
        operating_hours: operatingHours,
        note,
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (action === "update") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json(
          { error: "ID drop-box wajib disertakan." },
          { status: 400 },
        );
      }

      const updates: Parameters<typeof updateDropBox>[2] = {};

      if (typeof body.name === "string") {
        const trimmed = body.name.trim();
        if (!trimmed) {
          return NextResponse.json(
            { error: "Nama drop-box tidak boleh kosong." },
            { status: 400 },
          );
        }
        updates.name = trimmed;
      }

      if (typeof body.location_detail === "string") {
        const trimmed = body.location_detail.trim();
        if (!trimmed) {
          return NextResponse.json(
            { error: "Detail lokasi tidak boleh kosong." },
            { status: 400 },
          );
        }
        updates.location_detail = trimmed;
      }

      if (typeof body.operating_hours === "string" && body.operating_hours.trim()) {
        updates.operating_hours = body.operating_hours.trim();
      }

      if (body.accepted_types !== undefined) {
        updates.accepted_types = normalizeAcceptedTypes(body.accepted_types);
      }

      const parsedCap =
        body.capacity_percent !== undefined
          ? normalizeCapacity(body.capacity_percent)
          : null;
      if (body.capacity_percent !== undefined && parsedCap === null) {
        return NextResponse.json(
          { error: "Kapasitas harus berupa angka 0 hingga 100." },
          { status: 400 },
        );
      }
      if (parsedCap !== null) {
        updates.capacity_percent = parsedCap;
      }

      if (typeof body.status === "string") {
        if (!VALID_STATUSES.includes(body.status as DropBoxStatus)) {
          return NextResponse.json(
            { error: "Status drop-box tidak valid." },
            { status: 400 },
          );
        }
        updates.status = body.status as DropBoxStatus;
      } else if (parsedCap !== null) {
        updates.status = computeStatusFromCapacity(parsedCap);
      }

      if (body.note !== undefined) {
        updates.note =
          typeof body.note === "string" && body.note.trim()
            ? body.note.trim()
            : null;
      }

      const result = await updateDropBox(auth.supabase, id, updates);
      return NextResponse.json(result);
    }

    if (action === "delete") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json(
          { error: "ID drop-box wajib disertakan." },
          { status: 400 },
        );
      }
      const result = await deleteDropBox(auth.supabase, id);
      return NextResponse.json(result);
    }

    if (action === "seed_sample") {
      const result = await seedSampleDropBoxes(auth.supabase);
      return NextResponse.json(result);
    }

    if (action === "clear_all") {
      const result = await clearAllDropBoxes(auth.supabase);
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: "Aksi drop-box tidak dikenali." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Admin drop-box mutation error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses perubahan drop-box.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
