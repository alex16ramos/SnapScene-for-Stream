import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { OverlayState } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DEFAULT_OVERLAY_STATE: Omit<OverlayState, "room_id" | "updated_at"> = {
  image_url: null,
  is_visible: false,
  opacity: 1.0,
  scale: 1.0,
  pos_x: 50.0,
  pos_y: 50.0,
  auto_hide_seconds: 0,
  last_shown_at: null,
  audio_url: null,
  audio_status: "stopped",
  audio_volume: 0.8,
  audio_loop: false,
  audio_play_id: 0,
};

export function formatTimeRemaining(seconds: number): string {
  if (seconds <= 0) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function sanitizeRoomName(room: string): string {
  return room
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-");
}
