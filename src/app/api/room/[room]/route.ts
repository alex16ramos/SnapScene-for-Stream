import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRoomToken } from "@/lib/auth";
import { DEFAULT_OVERLAY_STATE } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { room: string } }
) {
  try {
    const room = params.room.trim().toLowerCase();
    const supabase = createAdminClient();

    const { searchParams } = new URL(req.url);
    const isReset = searchParams.get("reset") === "true";

    // Whenever demo is executed/reset or an explicit reset is triggered, return empty default state
    if (isReset || (room === "demo" && searchParams.get("init") === "true")) {
      const resetPayload = {
        room_id: room,
        ...DEFAULT_OVERLAY_STATE,
        image_url: null,
        is_visible: false,
        updated_at: new Date().toISOString(),
      };
      await supabase.from("overlay_states").upsert(resetPayload, { onConflict: "room_id" });
      if (room === "demo") {
        await supabase.from("media_library").delete().eq("room_id", "demo");
      }
      return NextResponse.json({ success: true, state: resetPayload });
    }

    // Ensure room exists
    await supabase.from("rooms").upsert(
      { id: room, title: room },
      { onConflict: "id", ignoreDuplicates: true }
    );

    // Fetch current overlay state
    const { data: state, error } = await supabase
      .from("overlay_states")
      .select("*")
      .eq("room_id", room)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    if (!state) {
      // Create initial default state
      const initial = {
        room_id: room,
        ...DEFAULT_OVERLAY_STATE,
      };

      const { data: created, error: createError } = await supabase
        .from("overlay_states")
        .insert(initial)
        .select()
        .single();

      if (createError) {
        return NextResponse.json(
          { success: false, message: createError.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true, state: created });
    }

    return NextResponse.json({ success: true, state });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { room: string } }
) {
  try {
    const room = params.room.trim().toLowerCase();
    const isDemo = room === "demo";
    const supabase = createAdminClient();

    const { searchParams } = new URL(req.url);
    if (searchParams.get("reset") === "true") {
      const resetPayload = {
        room_id: room,
        ...DEFAULT_OVERLAY_STATE,
        image_url: null,
        is_visible: false,
        updated_at: new Date().toISOString(),
      };
      await supabase.from("overlay_states").upsert(resetPayload, { onConflict: "room_id" });
      if (isDemo) {
        await supabase.from("media_library").delete().eq("room_id", "demo");
      }
      return NextResponse.json({ success: true, state: resetPayload });
    }

    // Verify authentication
    const cookieToken = req.cookies.get(`room_auth_${room}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    const token = headerToken || cookieToken;

    if (!token && !isDemo) {
      return NextResponse.json(
        { success: false, message: "No autorizado. Inicia sesión en la sala." },
        { status: 401 }
      );
    }

    if (token && !isDemo) {
      const isValid = await verifyRoomToken(token, room);
      if (!isValid) {
        return NextResponse.json(
          { success: false, message: "Token inválido o expirado" },
          { status: 403 }
        );
      }
    }

    const body = await req.json();

    // Whitelist only valid columns present in the overlay_states table schema.
    // Rich layer data (layers, scale_x, scale_y) and drawing are serialized into image_url text column.
    const ALLOWED_DB_COLUMNS = new Set([
      "room_id",
      "image_url",
      "is_visible",
      "opacity",
      "scale",
      "pos_x",
      "pos_y",
      "auto_hide_seconds",
      "last_shown_at",
      "audio_url",
      "audio_status",
      "audio_volume",
      "audio_loop",
      "audio_play_id",
      "updated_at",
    ]);

    const sanitizedDbPayload: Record<string, any> = {
      room_id: room,
      updated_at: new Date().toISOString(),
    };

    if (body && typeof body === "object") {
      for (const [key, value] of Object.entries(body)) {
        if (ALLOWED_DB_COLUMNS.has(key)) {
          sanitizedDbPayload[key] = value;
        }
      }
    }

    // Update overlay state
    const { data: updated, error } = await supabase
      .from("overlay_states")
      .upsert(sanitizedDbPayload, { onConflict: "room_id" })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, state: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { room: string } }
) {
  try {
    const room = params.room.trim().toLowerCase();
    const supabase = createAdminClient();

    const resetPayload = {
      room_id: room,
      ...DEFAULT_OVERLAY_STATE,
      image_url: null,
      is_visible: false,
      updated_at: new Date().toISOString(),
    };

    await supabase.from("overlay_states").upsert(resetPayload, { onConflict: "room_id" });
    if (room === "demo") {
      await supabase.from("media_library").delete().eq("room_id", "demo");
    }

    return NextResponse.json({ success: true, state: resetPayload });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
