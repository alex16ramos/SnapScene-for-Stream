export type MediaType = 'image' | 'audio';
export type AudioStatus = 'playing' | 'paused' | 'stopped';

export interface Room {
  id: string;
  title?: string;
  password_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface OverlayLayer {
  id: string;               // Unique id for the active layer
  name: string;             // Layer display name (e.g. "Logo", "Alerta GG")
  image_url: string;        // URL of image or GIF
  is_visible: boolean;      // Visibility toggle on overlay
  opacity: number;          // 0.00 to 1.00
  scale: number;            // 0.10 to 4.00 (uniform scale)
  scale_x?: number;         // 0.10 to 4.00 (width scale, defaults to 1.0)
  scale_y?: number;         // 0.10 to 4.00 (height scale, defaults to 1.0)
  pos_x: number;            // 0.00 to 100.00 (%)
  pos_y: number;            // 0.00 to 100.00 (%)
  auto_hide_seconds?: number; // 0 = permanent/manual, 5, 10, 15, 30...
  shown_at?: number;        // Timestamp when made visible
  z_index?: number;         // Stacking order
}

export interface OverlayState {
  room_id: string;
  
  // Active multiple layers
  layers?: OverlayLayer[];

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
  type: 'STATE_UPDATE' | 'PANIC_CLEAR' | 'SOUND_TRIGGER' | 'STOP_ALL_SOUNDS' | 'LAYERS_UPDATE' | 'MEDIA_UPDATE';
  payload?: any;
}
