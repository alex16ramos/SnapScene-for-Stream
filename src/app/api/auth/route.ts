import { NextRequest, NextResponse } from "next/server";
import { signRoomToken, verifyRoomToken, validatePassword } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { room, password } = body;

    if (!room || typeof room !== "string") {
      return NextResponse.json(
        { success: false, message: "Nombre de sala requerido" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();

    // Check custom room password from Supabase if exists
    let customRoomPassword: string | null = null;
    try {
      const supabase = createAdminClient();
      const { data: roomData } = await supabase
        .from("rooms")
        .select("password_hash")
        .eq("id", cleanRoom)
        .maybeSingle();

      if (roomData && roomData.password_hash) {
        customRoomPassword = roomData.password_hash;
      }
    } catch {
      // In case Supabase is not reachable or tables not yet created, fallback to env
    }

    const isValid = validatePassword(password || "", customRoomPassword);

    if (!isValid) {
      return NextResponse.json(
        { success: false, message: "Contraseña incorrecta para esta sala" },
        { status: 401 }
      );
    }

    const token = await signRoomToken(cleanRoom);

    const response = NextResponse.json({
      success: true,
      message: "Autenticación exitosa",
      token,
      room: cleanRoom,
    });

    // Set HttpOnly cookie for session persistence
    response.cookies.set(`room_auth_${cleanRoom}`, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json(
      { success: false, message },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const room = searchParams.get("room");

    if (!room) {
      return NextResponse.json({ authenticated: false }, { status: 400 });
    }

    const cleanRoom = room.trim().toLowerCase();
    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    const token = headerToken || cookieToken;

    if (!token) {
      return NextResponse.json({ authenticated: false });
    }

    const isValid = await verifyRoomToken(token, cleanRoom);
    return NextResponse.json({ authenticated: isValid, room: cleanRoom });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}
