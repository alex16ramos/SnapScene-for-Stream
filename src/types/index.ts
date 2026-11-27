export type MediaType = 'image' | 'audio';
export type AudioStatus = 'playing' | 'paused' | 'stopped';

export interface Room {
  id: string;
  title?: string;
  password_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface OverlayState {
  room_id: string;
  
  // Image / GIF controls
  image_url: string | null;
  is_visible: boolean;
  opacity: number;          // 0.00 to 1.00
  scale: number;            // 0.10 to 3.00
  pos_x: number;            // 0.00 to 100.00 (%)
  pos_y: number;            // 0.00 to 100.00 (%)
  auto_hide_seconds: number;// 0 = manual/infinite, 5, 10, 15, 30...
  last_shown_at: string | null;

  // Audio controls
  audio_url: string | null;
  audio_status: AudioStatus;
  audio_volume: number;     // 0.00 to 1.00
  audio_loop: boolean;
  audio_play_id: number;    // incremented whenever audio is played/triggered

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
  type: 'STATE_CHANGE' | 'PANIC_CLEAR' | 'AUDIO_TRIGGER' | 'IMAGE_TRIGGER';
  state: Partial<OverlayState>;
  timestamp: number;
}
