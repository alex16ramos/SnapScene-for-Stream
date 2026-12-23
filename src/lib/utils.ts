import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { OverlayState, OverlayLayer, DrawingLayer, DrawingStroke } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DEFAULT_DRAWING_LAYER: DrawingLayer = {
  is_visible: true,
  opacity: 1.0,
  strokes: [],
};

export const DEFAULT_OVERLAY_STATE: Omit<OverlayState, "room_id" | "updated_at"> = {
  layers: [],
  drawing: DEFAULT_DRAWING_LAYER,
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
 * Extracts a human-friendly simple name from a URL or filename.
 */
export function extractMediaName(url: string, fallback: string = "Elemento"): string {
  try {
    const parsed = new URL(url);
    const filename = parsed.pathname.split("/").pop() || "";
    const clean = decodeURIComponent(filename)
      .replace(/\.[^/.]+$/, "")
      .replace(/^\d+[-_]/, "")
      .replace(/[-_]/g, " ")
      .trim();

    // If clean name contains messy random hash or is too long, fallback to simple label
    if (!clean || clean.length > 28 || /^[a-f0-9]{12,}$/i.test(clean)) {
      return fallback;
    }

    return clean || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Normalizes GIPHY URLs.
 */
export function parseGiphyUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("giphy.com")) {
      if (
        (url.hostname.startsWith("media") || url.hostname.startsWith("i.")) &&
        trimmed.endsWith(".gif")
      ) {
        return trimmed;
      }

      const match = url.pathname.match(/\/(?:gifs|clips)\/(?:.*-)?([a-zA-Z0-9]+)\/?$/);
      if (match && match[1]) {
        return `https://media.giphy.com/media/${match[1]}/giphy.gif`;
      }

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
 * Cleans sound names by stripping unwanted MyInstants suffixes and metadata.
 */
export function cleanSoundTitle(rawName: string): string {
  if (!rawName) return "";
  return rawName
    .replace(/:\s*bot[oó]n\s*de\s*efectos\s*de\s*sonido.*$/i, "")
    .replace(/\s*-\s*Sound\s*Button.*$/i, "")
    .replace(/\s*-\s*Bot[oó]n\s*de\s*sonido.*$/i, "")
    .replace(/\s*\|\s*Myinstants.*$/i, "")
    .replace(/\s*-\s*Myinstants.*$/i, "")
    .replace(/\s*Myinstants.*$/i, "")
    .trim();
}

/**
 * Normalizes MyInstants audio URLs.
 */
export function parseMyInstantsUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("myinstants.com")) {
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
 * Validates and normalizes an external widget URL (only http/https allowed).
 */
export function sanitizeWidgetUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Try prepending https:// if user omitted scheme
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) {
      try {
        const withHttps = new URL(`https://${trimmed}`);
        return withHttps.toString();
      } catch {
        return "";
      }
    }
  }
  return "";
}

/**
 * Generates a clean default display name based on source capture URL.
 */
export function detectWidgetName(url: string, index: number = 1): string {
  const lower = (url || "").toLowerCase();
  if (lower.includes("chat")) return `Chat en Vivo ${index > 1 ? index : ""}`.trim();
  if (lower.includes("alert")) return `Alertas en Vivo ${index > 1 ? index : ""}`.trim();
  if (lower.includes("goal") || lower.includes("meta")) return `Meta en Vivo ${index > 1 ? index : ""}`.trim();
  if (lower.includes("timer") || lower.includes("clock") || lower.includes("reloj")) {
    return `Reloj / Contador ${index > 1 ? index : ""}`.trim();
  }
  return `Fuente ${index}`;
}

/**
 * Normalizes any layer object (image, text, or widget) to ensure valid properties.
 */
export function normalizeLayer(l: any, index: number = 0): OverlayLayer {
  const isText = l?.type === "text";
  const isWidget = l?.type === "widget";
  const rawUrl = l?.image_url || "";

  let name = l?.name;
  if (!name || name.toLowerCase().includes("capa principal")) {
    name = isText
      ? `Texto ${index + 1}`
      : isWidget
      ? detectWidgetName(l?.widget_url || "", index + 1)
      : `Imagen ${index + 1}`;
  }

  const baseLayer: OverlayLayer = {
    id: l?.id || `layer-${index}-${Date.now()}`,
    name,
    type: isText ? "text" : isWidget ? "widget" : "image",
    image_url: rawUrl,
    is_visible: l?.is_visible !== false,
    is_locked: Boolean(l?.is_locked),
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

  if (isText) {
    baseLayer.text = typeof l?.text === "string" ? l.text : "¡Texto Stream!";
    baseLayer.font_family = l?.font_family || "Impact";
    baseLayer.font_size = typeof l?.font_size === "number" && !isNaN(l.font_size) ? l.font_size : 48;
    baseLayer.is_bold = l?.is_bold ?? false;
    baseLayer.text_color = l?.text_color || "#FFFFFF";
    baseLayer.text_shadow_color = l?.text_shadow_color || "#000000";
    baseLayer.text_shadow_blur = typeof l?.text_shadow_blur === "number" ? l.text_shadow_blur : 4;
    baseLayer.line_height = typeof l?.line_height === "number" ? l.line_height : 1.2;
    baseLayer.text_align = l?.text_align === "left" || l?.text_align === "right" ? l.text_align : "center";
    baseLayer.bg_color = l?.bg_color || "transparent";
  }

  if (isWidget) {
    baseLayer.widget_url = sanitizeWidgetUrl(typeof l?.widget_url === "string" ? l.widget_url : "");
    baseLayer.widget_width =
      typeof l?.widget_width === "number" && !isNaN(l.widget_width)
        ? Math.max(120, Math.min(1920, l.widget_width))
        : 420;
    baseLayer.widget_height =
      typeof l?.widget_height === "number" && !isNaN(l.widget_height)
        ? Math.max(100, Math.min(1080, l.widget_height))
        : 600;
    baseLayer.widget_bg = typeof l?.widget_bg === "string" ? l.widget_bg : "transparent";
    baseLayer.widget_blur = Boolean(l?.widget_blur);
    baseLayer.widget_radius =
      typeof l?.widget_radius === "number" && !isNaN(l.widget_radius)
        ? Math.max(0, Math.min(48, l.widget_radius))
        : 12;
    baseLayer.widget_reload_id =
      typeof l?.widget_reload_id === "number" ? l.widget_reload_id : 1;
  }

  return baseLayer;
}

/**
 * Computes CSS z-index ensuring source capture layers ("widget") always stack above images and texts.
 * - Image & Text tier: 101..470 (100 + relative, +190 when selected in preview)
 * - Source capture tier: 501..870 (500 + relative, +190 when selected in preview)
 */
export function getLayerZIndex(
  layer: OverlayLayer,
  fallbackIndex: number = 0,
  isSelected: boolean = false
): number {
  const raw =
    typeof layer.z_index === "number" && !isNaN(layer.z_index)
      ? layer.z_index
      : fallbackIndex + 1;
  const relative = Math.max(1, Math.min(180, raw));
  const selectedBoost = isSelected ? 190 : 0;

  if (layer.type === "widget") {
    return 500 + relative + selectedBoost;
  }
  return 100 + relative + selectedBoost;
}

/**
 * Normalizes the drawing layer state.
 */
export function normalizeDrawing(d: any): DrawingLayer {
  if (!d || typeof d !== "object") {
    return DEFAULT_DRAWING_LAYER;
  }

  const seenIds = new Set<string>();

  return {
    is_visible: d.is_visible !== false,
    opacity: typeof d.opacity === "number" && !isNaN(d.opacity) ? d.opacity : 1.0,
    strokes: Array.isArray(d.strokes)
      ? d.strokes
          .filter((s: any) => s && Array.isArray(s.points) && s.points.length > 0)
          .map((s: any, idx: number) => {
            let strokeId = s.id && typeof s.id === "string" ? s.id : `stroke-${idx}-${Date.now()}`;
            if (seenIds.has(strokeId)) {
              strokeId = `${strokeId}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
            }
            seenIds.add(strokeId);
            return {
              id: strokeId,
              tool: s.tool || "pencil",
              points: s.points.map((pt: any) => ({
                x: typeof pt.x === "number" ? pt.x : Number(pt.x) || 0,
                y: typeof pt.y === "number" ? pt.y : Number(pt.y) || 0,
              })),
              color: s.color || "#EF4444",
              width: typeof s.width === "number" && !isNaN(s.width) ? s.width : 8,
              opacity: typeof s.opacity === "number" && !isNaN(s.opacity) ? s.opacity : 1.0,
            };
          })
      : [],
  };
}

/**
 * Extracts normalized active layers array from state.
 */
export function getLayersFromState(state: OverlayState): OverlayLayer[] {
  if (state.layers && Array.isArray(state.layers) && state.layers.length > 0) {
    return state.layers.map((l, i) => normalizeLayer(l, i));
  }

  if (state.image_url) {
    const trimmed = state.image_url.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && Array.isArray(parsed.layers)) {
          return parsed.layers.map((l: any, i: number) => normalizeLayer(l, i));
        }
      } catch {
        // Fallback below
      }
    }

    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((l, i) => normalizeLayer(l, i));
        }
      } catch {
        // Fallback below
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
 * Extracts normalized drawing layer from state.
 */
export function getDrawingFromState(state: OverlayState): DrawingLayer {
  if (state.drawing && typeof state.drawing === "object") {
    return normalizeDrawing(state.drawing);
  }

  if (state.image_url) {
    const trimmed = state.image_url.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && parsed.drawing) {
          return normalizeDrawing(parsed.drawing);
        }
      } catch {
        // Fallback below
      }
    }
  }

  return DEFAULT_DRAWING_LAYER;
}

/**
 * Serializes layers and drawing layer into OverlayState.
 */
export function serializeLayersToState(
  layers: OverlayLayer[],
  drawing?: DrawingLayer
): Partial<OverlayState> {
  const normalizedLayers = layers.map((l, i) => normalizeLayer(l, i));
  const normalizedDrawing = drawing ? normalizeDrawing(drawing) : DEFAULT_DRAWING_LAYER;

  const payload = {
    layers: normalizedLayers,
    drawing: normalizedDrawing,
  };
  const jsonString = JSON.stringify(payload);
  const firstVisible = normalizedLayers.find((l) => l.is_visible) || normalizedLayers[0];

  return {
    layers: normalizedLayers,
    drawing: normalizedDrawing,
    image_url: jsonString,
    is_visible: normalizedLayers.some((l) => l.is_visible) || (normalizedDrawing.is_visible && normalizedDrawing.strokes.length > 0),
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

/**
 * Calculates the shortest distance from a point (px, py) to a line segment (x1, y1)-(x2, y2).
 */
export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Checks if a drawing stroke intersects a circle with given center (cx, cy) and radius.
 */
export function strokeIntersectsCircle(
  stroke: DrawingStroke,
  cx: number,
  cy: number,
  radius: number
): boolean {
  if (!stroke.points || stroke.points.length === 0) return false;
  const effectiveRadius = radius + Math.max((stroke.width || 8) / 2, 8) + 6;

  // Single dot
  if (stroke.points.length === 1) {
    return Math.hypot(stroke.points[0].x - cx, stroke.points[0].y - cy) <= effectiveRadius;
  }

  // Check segments between consecutive points
  for (let i = 0; i < stroke.points.length - 1; i++) {
    const p1 = stroke.points[i];
    const p2 = stroke.points[i + 1];
    if (distToSegment(cx, cy, p1.x, p1.y, p2.x, p2.y) <= effectiveRadius) {
      return true;
    }
  }

  // Also check individual vertices
  for (let i = 0; i < stroke.points.length; i++) {
    const pt = stroke.points[i];
    if (Math.hypot(pt.x - cx, pt.y - cy) <= effectiveRadius) {
      return true;
    }
  }

  return false;
}
