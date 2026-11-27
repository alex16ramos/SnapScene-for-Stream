import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRoomToken } from "@/lib/auth";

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

    // Verify authorization
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;
    const token = headerToken || cookieToken;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "No autorizado para subir archivos" },
        { status: 401 }
      );
    }

    const isValid = await verifyRoomToken(token, cleanRoom);
    if (!isValid) {
      return NextResponse.json(
        { success: false, message: "Sesión inválida o expirada" },
        { status: 403 }
      );
    }

    const supabase = createAdminClient();

    // Sanitize filename & create unique path
    const fileExt = file.name.split(".").pop() || "bin";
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
          message: `Error al subir a Supabase Storage: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from("overlay-media").getPublicUrl(uploadData.path);

    // Save record to media_library table
    try {
      await supabase.from("media_library").insert({
        room_id: cleanRoom,
        name: file.name,
        url: publicUrl,
        media_type: mediaType === "audio" ? "audio" : "image",
        size_bytes: file.size,
      });
    } catch {
      // Non-critical if table doesn't exist yet
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      path: uploadData.path,
      name: file.name,
      size: file.size,
      mediaType,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
