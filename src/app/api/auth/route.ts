import { NextRequest, NextResponse } from "next/server";
import { signRoomToken, verifyRoomToken, validatePassword } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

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

    if (typeof password !== "string" || password.length === 0) {
      return NextResponse.json(
        { success: false, message: "La contraseña no puede estar vacía" },
        { status: 400 }
      );
    }

    const cleanRoom = room.trim().toLowerCase();
    if (cleanRoom === "demo") {
      const token = await signRoomToken("demo");
      const res = NextResponse.json({
        authenticated: true,
        has_password: false,
        room: "demo",
        token,
      });
      res.cookies.set("room_auth_demo", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      return res;
    }
    const supabase = createAdminClient();

    // 1. Check if room exists in Supabase and has a password
    let customRoomPassword: string | null = null;
    let roomExists = false;

    try {
      const { data: roomData } = await supabase
        .from("rooms")
        .select("id, password_hash")
        .eq("id", cleanRoom)
        .maybeSingle();

      if (roomData) {
        roomExists = true;
        if (roomData.password_hash) {
          customRoomPassword = roomData.password_hash;
        }
      }
    } catch {
      // In case Supabase is temporarily unreachable
    }

    // 2. If room does NOT exist or does NOT have a password set yet:
    // Create/set the room password with the user-provided password (any length & characters)
    if (!roomExists || !customRoomPassword) {
      try {
        await supabase.from("rooms").upsert(
          {
            id: cleanRoom,
            title: cleanRoom,
            password_hash: password,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

        // Ensure overlay_states initial record exists
        await supabase.from("overlay_states").upsert(
          {
            room_id: cleanRoom,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "room_id", ignoreDuplicates: true }
        );
      } catch (upsertErr) {
        console.error("Error setting initial room password:", upsertErr);
      }
    } else {
      // 3. Room already has a password -> Validate input
      const isValid = validatePassword(password, customRoomPassword);

      if (!isValid) {
        return NextResponse.json(
          { success: false, message: "Contraseña incorrecta para esta sala" },
          { status: 401 }
        );
      }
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
      return NextResponse.json({ authenticated: false, has_password: false }, { status: 400 });
    }

    const cleanRoom = room.trim().toLowerCase();
    if (cleanRoom === "demo") {
      const token = await signRoomToken("demo");
      const res = NextResponse.json({
        authenticated: true,
        has_password: false,
        room: "demo",
        token,
      });
      res.cookies.set("room_auth_demo", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      return res;
    }
    const supabase = createAdminClient();

    // Check if room has a password set
    let hasPassword = false;
    try {
      const { data: roomData } = await supabase
        .from("rooms")
        .select("password_hash")
        .eq("id", cleanRoom)
        .maybeSingle();

      hasPassword = !!(roomData && roomData.password_hash);
    } catch {
      // Fallback
    }

    const cookieToken = req.cookies.get(`room_auth_${cleanRoom}`)?.value;
    const authHeader = req.headers.get("authorization");
    const headerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : null;

    const token = headerToken || cookieToken;

    if (!token) {
      return NextResponse.json({
        authenticated: false,
        has_password: hasPassword,
        room: cleanRoom,
      });
    }

    const isValid = await verifyRoomToken(token, cleanRoom);
    return NextResponse.json({
      authenticated: isValid,
      has_password: hasPassword,
      room: cleanRoom,
    });
  } catch {
    return NextResponse.json({ authenticated: false, has_password: false });
  }
}
