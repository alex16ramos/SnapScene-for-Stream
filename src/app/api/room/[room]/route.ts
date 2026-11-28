import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRoomToken } from "@/lib/auth";
import { DEFAULT_OVERLAY_STATE } from "@/lib/utils";

export async function GET(
  req: NextRequest,
  { params }: { params: { room: string } }
) {
  try {
    const room = params.room.trim().toLowerCase();
    const supabase = createAdminClient();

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

    // Verify authentication
    const cookieToken = req.cookies.get(`room_auth_${room}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    const token = headerToken || cookieToken;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "No autorizado. Inicia sesión en la sala." },
        { status: 401 }
      );
    }

    const isValid = await verifyRoomToken(token, room);
    if (!isValid) {
      return NextResponse.json(
        { success: false, message: "Token inválido o expirado" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const supabase = createAdminClient();

    // Separate virtual/nested fields like 'layers' that are not database columns in overlay_states
    // (layers is already serialized into image_url text column by serializeLayersToState)
    const { layers: _ignoredLayers, ...cleanDbPayload } = body;

    // Update overlay state
    const { data: updated, error } = await supabase
      .from("overlay_states")
      .upsert(
        {
          room_id: room,
          ...cleanDbPayload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "room_id" }
      )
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
