import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { OverlayState, OverlayLayer } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DEFAULT_OVERLAY_STATE: Omit<OverlayState, "room_id" | "updated_at"> = {
  layers: [],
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

/**
 * Extracts a human-friendly name from a URL or filename, cleaning timestamps and extensions.
 */
export function extractMediaName(url: string, fallback: string = "Elemento"): string {
  try {
    const parsed = new URL(url);
    const filename = parsed.pathname.split("/").pop() || "";
    // Remove query params, extension and leading timestamp like 1795769719478-
    const clean = decodeURIComponent(filename)
      .replace(/\.[^/.]+$/, "")
      .replace(/^\d+[-_]/, "")
      .replace(/[-_]/g, " ")
      .trim();

    return clean || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Normalizes GIPHY URLs. If user pastes a GIPHY web page link (e.g. https://giphy.com/gifs/cat-12345),
 * converts it into the direct gif source URL (https://media.giphy.com/media/12345/giphy.gif).
 */
export function parseGiphyUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("giphy.com")) {
      // Direct media link already
      if (
        (url.hostname.startsWith("media") || url.hostname.startsWith("i.")) &&
        trimmed.endsWith(".gif")
      ) {
        return trimmed;
      }

      // Format: /gifs/slug-id, /gifs/id, or /clips/id
      const match = url.pathname.match(/\/(?:gifs|clips)\/(?:.*-)?([a-zA-Z0-9]+)\/?$/);
      if (match && match[1]) {
        return `https://media.giphy.com/media/${match[1]}/giphy.gif`;
      }

      // Format: /embed/id or /media/id
      const embedMatch = url.pathname.match(/\/(?:embed|media)\/([a-zA-Z0-9]+)/);
      if (embedMatch && embedMatch[1]) {
        return `https://media.giphy.com/media/${embedMatch[1]}/giphy.gif`;
      }
    }
  } catch {
    // Return original
  }
  return trimmed;
}

/**
 * Normalizes MyInstants audio URLs.
 */
export function parseMyInstantsUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("myinstants.com")) {
      // Direct mp3 link already
      if (trimmed.endsWith(".mp3")) {
        return trimmed;
      }
    }
  } catch {
    // Return original
  }
  return trimmed;
}

/**
 * Normalizes any layer object to ensure all numeric properties exist and are valid numbers.
 */
export function normalizeLayer(l: any, index: number = 0): OverlayLayer {
  const rawUrl = l?.image_url || "";
  const defaultName = rawUrl
    ? extractMediaName(rawUrl, `Imagen ${index + 1}`)
    : `Imagen ${index + 1}`;

  // Purge any awkward "Capa Principal"
  let name = l?.name;
  if (!name || name.toLowerCase().includes("capa principal")) {
    name = defaultName;
  }
  if (!name || name.toLowerCase().includes("capa principal")) {
    name = `Imagen ${index + 1}`;
  }

  return {
    id: l?.id || `layer-${index}-${Date.now()}`,
    name,
    image_url: rawUrl,
    is_visible: l?.is_visible !== false,
    opacity: typeof l?.opacity === "number" && !isNaN(l.opacity) ? l.opacity : 1.0,
    scale: typeof l?.scale === "number" && !isNaN(l.scale) ? l.scale : 1.0,
    scale_x: typeof l?.scale_x === "number" && !isNaN(l.scale_x) ? l.scale_x : 1.0,
    scale_y: typeof l?.scale_y === "number" && !isNaN(l.scale_y) ? l.scale_y : 1.0,
    pos_x: typeof l?.pos_x === "number" && !isNaN(l.pos_x) ? l.pos_x : 50.0,
    pos_y: typeof l?.pos_y === "number" && !isNaN(l.pos_y) ? l.pos_y : 50.0,
    auto_hide_seconds: typeof l?.auto_hide_seconds === "number" ? l.auto_hide_seconds : 0,
    shown_at: typeof l?.shown_at === "number" ? l.shown_at : Date.now(),
    z_index: typeof l?.z_index === "number" ? l.z_index : index + 1,
  };
}

/**
 * Extracts normalized active layers array from state, handling both JSON-serialized
 * layers in `image_url` and single legacy `image_url`.
 */
export function getLayersFromState(state: OverlayState): OverlayLayer[] {
  if (state.layers && Array.isArray(state.layers) && state.layers.length > 0) {
    return state.layers.map((l, i) => normalizeLayer(l, i));
  }

  if (state.image_url) {
    const trimmed = state.image_url.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((l, i) => normalizeLayer(l, i));
        }
      } catch {
        // Fallback to single layer below
      }
    }

    // Single legacy image layer
    return [
      normalizeLayer({
        id: "default-layer",
        name: extractMediaName(state.image_url, "Imagen 1"),
        image_url: state.image_url,
        is_visible: state.is_visible,
        opacity: state.opacity,
        scale: state.scale,
        scale_x: state.scale_x ?? 1.0,
        scale_y: state.scale_y ?? 1.0,
        pos_x: state.pos_x,
        pos_y: state.pos_y,
        auto_hide_seconds: state.auto_hide_seconds,
        shown_at: state.last_shown_at ? new Date(state.last_shown_at).getTime() : Date.now(),
        z_index: 1,
      }),
    ];
  }

  return [];
}

/**
 * Serializes layers into OverlayState so it persists in Supabase `image_url TEXT` column
 * without needing manual schema migrations.
 */
export function serializeLayersToState(layers: OverlayLayer[]): Partial<OverlayState> {
  const normalizedLayers = layers.map((l, i) => normalizeLayer(l, i));
  const jsonString = JSON.stringify(normalizedLayers);
  const firstVisible = normalizedLayers.find((l) => l.is_visible) || normalizedLayers[0];

  return {
    layers: normalizedLayers,
    image_url: jsonString,
    is_visible: normalizedLayers.some((l) => l.is_visible),
    opacity: firstVisible ? firstVisible.opacity : 1,
    scale: firstVisible ? firstVisible.scale : 1,
    scale_x: firstVisible ? firstVisible.scale_x ?? 1 : 1,
    scale_y: firstVisible ? firstVisible.scale_y ?? 1 : 1,
    pos_x: firstVisible ? firstVisible.pos_x : 50,
    pos_y: firstVisible ? firstVisible.pos_y : 50,
    auto_hide_seconds: firstVisible ? firstVisible.auto_hide_seconds || 0 : 0,
    last_shown_at: new Date().toISOString(),
  };
}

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
