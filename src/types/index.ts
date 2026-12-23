export type MediaType = 'image' | 'audio';
export type AudioStatus = 'playing' | 'paused' | 'stopped';
export type LayerType = 'image' | 'text' | 'widget';

export interface Room {
  id: string;
  title?: string;
  password_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface OverlayLayer {
  id: string;               // Unique id for the active layer
  name: string;             // Layer display name (e.g. "Imagen 1", "Texto 1")
  type?: LayerType;         // 'image' | 'text' (defaults to 'image')
  image_url: string;        // URL of image or GIF (for text, optional or empty)
  is_visible: boolean;      // Visibility toggle on overlay
  is_locked?: boolean;      // Lock toggle (prevents dragging/resizing and passes pointer events through)
  opacity: number;          // 0.00 to 1.00
  scale: number;            // 0.10 to 4.00 (uniform scale)
  scale_x?: number;         // 0.10 to 4.00 (width scale, defaults to 1.0)
  scale_y?: number;         // 0.10 to 4.00 (height scale, defaults to 1.0)
  pos_x: number;            // 0.00 to 100.00 (%)
  pos_y: number;            // 0.00 to 100.00 (%)
  auto_hide_seconds?: number; // 0 = permanent/manual, 5, 10, 15, 30...
  shown_at?: number;        // Timestamp when made visible
  z_index?: number;         // Stacking order

  // Text layer specific properties (up to 5 text boxes)
  text?: string;
  font_family?: string;
  font_size?: number;       // In px at 1920x1080 stage (e.g. 48)
  is_bold?: boolean;
  text_color?: string;      // Hex/RGB e.g. '#ffffff'
  text_shadow_color?: string; // Hex/RGB e.g. '#000000'
  text_shadow_blur?: number;  // 0 to 30 px
  line_height?: number;     // 0.8 to 2.5
  text_align?: 'left' | 'center' | 'right';
  bg_color?: string;        // Box background color (e.g. 'transparent' or '#00000080')

  // Source capture iframe layer specific properties (up to 5 sources)
  widget_url?: string;      // URL of external browser source
  widget_width?: number;    // Native width in px on 1920x1080 stage (default 420)
  widget_height?: number;   // Native height in px on 1920x1080 stage (default 600)
  widget_bg?: string;       // Optional container background ('transparent', 'rgba(...)')
  widget_blur?: boolean;    // Optional glassmorphism backdrop blur
  widget_radius?: number;   // Container border radius in px (0 to 32)
  widget_reload_id?: number;// Forces iframe reload when incremented
}

export interface DrawingPoint {
  x: number; // Coordinate in 1920x1080 stage
  y: number; // Coordinate in 1920x1080 stage
}

export interface DrawingStroke {
  id: string;
  tool: 'pencil' | 'eraser';
  points: DrawingPoint[];
  color: string;
  width: number;
  opacity: number;
}

export interface DrawingLayer {
  is_visible: boolean;
  opacity: number;
  strokes: DrawingStroke[];
}

export interface OverlayState {
  room_id: string;

  // Active multiple layers (images and text boxes)
  layers?: OverlayLayer[];

  // Single unified drawing layer
  drawing?: DrawingLayer;

  // Primary image controls (backwards-compatible & serialization fallback)
  image_url: string | null;
  is_visible: boolean;
  opacity: number;          // 0.00 to 1.00
  scale: number;            // 0.10 to 3.00
  scale_x?: number;         // 0.10 to 4.00
  scale_y?: number;         // 0.10 to 4.00
  pos_x: number;            // 0.00 to 100.00 (%)
  pos_y: number;            // 0.00 to 100.00 (%)
  auto_hide_seconds: number;// 0 = manual/infinite, 5, 10, 15, 30...
  last_shown_at: string | null;

  // Background / Primary Audio controls
  audio_url: string | null;
  audio_status: AudioStatus;
  audio_volume: number;     // 0.00 to 1.00
  audio_loop: boolean;
  audio_play_id: number;

  updated_at: string;
}

export interface MediaItem {
  id: string;
  room_id: string;
  name: string;
  url: string;
  media_type: MediaType;
  size_bytes?: number;
  created_at: string;
}

export interface SoundTrigger {
  id: string;
  url: string;
  volume: number;
  timestamp: number;
}

export interface AuthVerifyRequest {
  room: string;
  password?: string;
}

export interface AuthVerifyResponse {
  success: boolean;
  message?: string;
  token?: string;
}

export interface BroadcastUpdateEvent {
  type:
  | 'STATE_UPDATE'
  | 'PANIC_CLEAR'
  | 'SOUND_TRIGGER'
  | 'STOP_ALL_SOUNDS'
  | 'LAYERS_UPDATE'
  | 'DRAWING_UPDATE'
  | 'MEDIA_UPDATE';
  payload?: any;
}
