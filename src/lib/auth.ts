import { SignJWT, jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || "default-secret-key-replace-in-env-at-least-32-chars-long"
);

export async function signRoomToken(roomId: string): Promise<string> {
  return new SignJWT({ room: roomId, role: "moderator" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function verifyRoomToken(token: string, expectedRoom: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (payload.room === expectedRoom || payload.room === "*") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function validatePassword(inputPassword: string, customRoomPassword?: string | null): boolean {
  const masterPassword = process.env.CONTROL_PASSWORD || "snapscene123";
  
  // Check if matches custom room password
  if (customRoomPassword && inputPassword === customRoomPassword) {
    return true;
  }
  
  // Check if matches master environment password
  if (inputPassword === masterPassword) {
    return true;
  }

  return false;
}
