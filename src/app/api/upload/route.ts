import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRoomToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_AUDIO_SIZE_BYTES = 512 * 1024; // 0.5 MB (512 KB)
const MAX_ITEMS_PER_TYPE = 10;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const room = formData.get("room") as string;
    const mediaType = (formData.get("mediaType") as string) || "image";
    const file = formData.get("file") as File | null;

    if (!room || !file) {
      return NextResponse.json(
        { success: false, message: "Archivo y nombre de sala requeridos" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    const isDemo = cleanRoom === "demo";

    // Verify authorization
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;
    const token = headerToken || cookieToken;

    if (!token && !isDemo) {
      return NextResponse.json(
        { success: false, message: "No autorizado para subir archivos" },
        { status: 401 }
      );
    }

    if (token && !isDemo) {
      const isValid = await verifyRoomToken(token, cleanRoom);
      if (!isValid) {
        return NextResponse.json(
          { success: false, message: "Sesión inválida o expirada" },
          { status: 403 }
        );
      }
    }

    // Validate file size
    if (mediaType === "image" && file.size > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: `La imagen supera el peso máximo permitido de 8 MB (${(file.size / 1024 / 1024).toFixed(1)} MB)`,
        },
        { status: 400 }
      );
    }

    if (mediaType === "audio" && file.size > MAX_AUDIO_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: `El audio supera el peso máximo permitido de 0.5 MB (500 KB) (${Math.round(file.size / 1024)} KB)`,
        },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Check 10-item limit for the room
    const targetType = mediaType === "audio" ? "audio" : "image";
    const { count, error: countError } = await supabase
      .from("media_library")
      .select("*", { count: "exact", head: true })
      .eq("room_id", cleanRoom)
      .eq("media_type", targetType);

    if (!countError && typeof count === "number" && count >= MAX_ITEMS_PER_TYPE) {
      return NextResponse.json(
        {
          success: false,
          message: `Límite alcanzado: Ya tienes ${MAX_ITEMS_PER_TYPE} ${
            targetType === "audio" ? "sonidos" : "imágenes"
          } guardados. Elimina uno de la botonera antes de subir otro.`,
        },
        { status: 400 }
      );
    }

    // Sanitize filename & create unique path
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const timestamp = Date.now();
    const filePath = `${cleanRoom}/${timestamp}-${cleanFileName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    // Upload to 'overlay-media' bucket
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("overlay-media")
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        {
          success: false,
          message: `Error al almacenar el archivo: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from("overlay-media").getPublicUrl(uploadData.path);

    const defaultSimpleName =
      targetType === "audio"
        ? `Sonido ${(count ?? 0) + 1}`
        : `Imagen ${(count ?? 0) + 1}`;

    // Save record to media_library table
    const { data: insertedItem, error: insertError } = await supabase
      .from("media_library")
      .insert({
        room_id: cleanRoom,
        name: defaultSimpleName,
        url: publicUrl,
        media_type: targetType,
        size_bytes: file.size,
      })
      .select()
      .single();

    return NextResponse.json({
      success: true,
      url: publicUrl,
      item: insertedItem,
      path: uploadData.path,
      name: file.name,
      size: file.size,
      mediaType: targetType,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
