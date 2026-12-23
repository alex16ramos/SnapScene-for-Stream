import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeRoomName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const raw = new URL(req.url).searchParams.get("room") || "";
    const cleanRoom = sanitizeRoomName(raw);

    if (!cleanRoom || cleanRoom.length < 2 || !/[a-z0-9]/.test(cleanRoom)) {
      return NextResponse.json({
        success: true,
        room: cleanRoom,
        exists: false,
        available: false,
        invalid: true,
      });
    }

    if (cleanRoom === "demo") {
      return NextResponse.json({
        success: true,
        room: "demo",
        exists: true,
        available: false,
        reserved: true,
      });
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("rooms")
      .select("id, password_hash")
      .eq("id", cleanRoom)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { success: false, message: "No se pudo verificar el nombre de la sala." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      room: cleanRoom,
      exists: Boolean(data),
      available: !data,
      has_password: Boolean(data?.password_hash),
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "No se pudo verificar el nombre de la sala." },
      { status: 500 }
    );
  }
}
