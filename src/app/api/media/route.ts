import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRoomToken } from "@/lib/auth";
import { cleanSoundTitle } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MAX_ITEMS_PER_TYPE = 10;

// GET /api/media?room=xxx
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const room = searchParams.get("room");

    if (!room) {
      return NextResponse.json(
        { success: false, message: "Sala requerida" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("media_library")
      .select("*")
      .eq("room_id", cleanRoom)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const images = (data || []).filter((item) => item.media_type === "image");
    const audios = (data || []).filter((item) => item.media_type === "audio");

    return NextResponse.json({
      success: true,
      images,
      audios,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

// POST /api/media (save link/preset to library)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { room, name, url, mediaType } = body;

    if (!room || !url || !name) {
      return NextResponse.json(
        { success: false, message: "Datos incompletos" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    const isDemo = cleanRoom === "demo";
    const targetType = mediaType === "audio" ? "audio" : "image";

    // Verify token
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;
    const token = headerToken || cookieToken;

    if (!token && !isDemo) {
      return NextResponse.json({ success: false, message: "No autorizado" }, { status: 401 });
    }

    if (token && !isDemo) {
      const isValid = await verifyRoomToken(token, cleanRoom);
      if (!isValid) {
        return NextResponse.json({ success: false, message: "Sesión inválida" }, { status: 403 });
      }
    }

    const supabase = createAdminClient();

    // Check count limit (10 items)
    const { count, error: countError } = await supabase
      .from("media_library")
      .select("*", { count: "exact", head: true })
      .eq("room_id", cleanRoom)
      .eq("media_type", targetType);

    if (!countError && typeof count === "number" && count >= MAX_ITEMS_PER_TYPE) {
      return NextResponse.json(
        {
          success: false,
          message: `Límite alcanzado: Máximo ${MAX_ITEMS_PER_TYPE} ${
            targetType === "audio" ? "sonidos" : "imágenes"
          } en la botonera.`,
        },
        { status: 400 }
      );
    }

    const defaultSimpleName =
      targetType === "audio"
        ? `Sonido ${(count ?? 0) + 1}`
        : `Imagen ${(count ?? 0) + 1}`;

    let cleanInputName = name.trim();
    if (targetType === "audio") {
      cleanInputName = cleanSoundTitle(cleanInputName);
    }
    const finalName =
      !cleanInputName ||
      cleanInputName.startsWith("http") ||
      cleanInputName.includes(".gif") ||
      cleanInputName.includes(".mp3")
        ? defaultSimpleName
        : cleanInputName;

    const { data: item, error: insertError } = await supabase
      .from("media_library")
      .insert({
        room_id: cleanRoom,
        name: finalName,
        url: url.trim(),
        media_type: targetType,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { success: false, message: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, item });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

// DELETE /api/media?id=xxx&room=xxx
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const room = searchParams.get("room");

    if (!id || !room) {
      return NextResponse.json(
        { success: false, message: "ID y sala requeridos" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    const isDemo = cleanRoom === "demo";

    // Verify token
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;
    const token = headerToken || cookieToken;

    if (!token && !isDemo) {
      return NextResponse.json({ success: false, message: "No autorizado" }, { status: 401 });
    }

    if (token && !isDemo) {
      const isValid = await verifyRoomToken(token, cleanRoom);
      if (!isValid) {
        return NextResponse.json({ success: false, message: "Sesión inválida" }, { status: 403 });
      }
    }

    const supabase = createAdminClient();

    const { error } = await supabase
      .from("media_library")
      .delete()
      .eq("id", id)
      .eq("room_id", cleanRoom);

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: "Elemento eliminado" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

// PATCH /api/media (rename item in library)
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, room, name } = body;

    if (!id || !room || !name || typeof name !== "string") {
      return NextResponse.json(
        { success: false, message: "ID, sala y nuevo nombre requeridos" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    const cleanName = name.trim().slice(0, 60);

    if (!cleanName) {
      return NextResponse.json(
        { success: false, message: "El nombre no puede estar vacío" },
        { status: 400 }
      );
    }

    const isDemo = cleanRoom === "demo";

    // Verify token
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;
    const token = headerToken || cookieToken;

    if (!token && !isDemo) {
      return NextResponse.json({ success: false, message: "No autorizado" }, { status: 401 });
    }

    if (token && !isDemo) {
      const isValid = await verifyRoomToken(token, cleanRoom);
      if (!isValid) {
        return NextResponse.json({ success: false, message: "Sesión inválida" }, { status: 403 });
      }
    }

    const supabase = createAdminClient();

    const { data: item, error: updateError } = await supabase
      .from("media_library")
      .update({ name: cleanName })
      .eq("id", id)
      .eq("room_id", cleanRoom)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json(
        { success: false, message: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, item });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
