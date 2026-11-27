"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { OverlayState } from "@/types";
import { DEFAULT_OVERLAY_STATE } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PasswordGate } from "./PasswordGate";
import { RoomHeader } from "./RoomHeader";
import { LivePreviewCanvas } from "./LivePreviewCanvas";
import { ImageControls } from "./ImageControls";
import { AudioControls } from "./AudioControls";

interface ControlPanelProps {
  room: string;
}

export function ControlPanel({ room }: ControlPanelProps) {
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isConnected, setIsConnected] = useState(false);

  const [state, setState] = useState<OverlayState>({
    room_id: room,
    ...DEFAULT_OVERLAY_STATE,
    updated_at: new Date().toISOString(),
  });

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Check Authentication on Mount
  useEffect(() => {
    async function checkAuth() {
      try {
        const savedToken = localStorage.getItem(`snapscene_auth_${room}`);
        const res = await fetch(`/api/auth?room=${room}`, {
          headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
        });
        const data = await res.json();
        if (data.authenticated) {
          setToken(savedToken || "cookie-session");
        }
      } catch {
        // Fallback to password prompt
      } finally {
        setIsAuthChecking(false);
      }
    }

    checkAuth();
  }, [room]);

  // 2. Fetch Initial State from API
  const fetchRoomState = useCallback(async () => {
    try {
      const res = await fetch(`/api/room/${room}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.state) {
          setState(data.state);
        }
      }
    } catch {
      // Fallback
    }
  }, [room]);

  // 3. Setup Supabase Realtime Channel (Broadcast + DB changes)
  useEffect(() => {
    if (!token) return;

    fetchRoomState();

    const supabase = createClient();
    const cleanRoom = room.trim().toLowerCase();

    const channel = supabase
      .channel(`obs-overlay-${cleanRoom}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "overlay_states",
          filter: `room_id=eq.${cleanRoom}`,
        },
        (payload) => {
          if (payload.new) {
            setState(payload.new as OverlayState);
          }
        }
      )
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setState((prev) => ({
          ...prev,
          is_visible: false,
          audio_status: "stopped",
        }));
      })
      .subscribe((status) => {
        setIsConnected(status === "SUBSCRIBED");
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room, token, fetchRoomState]);

  // 4. Update state to API (persists in Supabase)
  const persistState = useCallback(
    async (partial: Partial<OverlayState>) => {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }

        await fetch(`/api/room/${room}`, {
          method: "POST",
          headers,
          body: JSON.stringify(partial),
        });
      } catch {
        // Safe catch
      }
    },
    [room, token]
  );

  // 5. Broadcast instant changes for zero latency (sliders & dragging)
  const broadcastChange = useCallback(
    (partial: Partial<OverlayState>) => {
      // Update local state immediately for snappy UI
      setState((prev) => ({ ...prev, ...partial }));

      // Broadcast to OBS overlay via WebSocket
      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "STATE_UPDATE",
          payload: partial,
        });
      }

      // Debounce persistent DB write to prevent hammering Postgres on continuous slider drags
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        persistState(partial);
      }, 350);
    },
    [persistState]
  );

  // 6. Direct update (commits immediately to DB & broadcasts)
  const handleUpdate = useCallback(
    (partial: Partial<OverlayState>) => {
      setState((prev) => ({ ...prev, ...partial }));

      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "STATE_UPDATE",
          payload: partial,
        });
      }

      persistState(partial);
    },
    [persistState]
  );

  // 7. Panic Button ("Limpiar Todo")
  const handlePanic = useCallback(() => {
    const panicData: Partial<OverlayState> = {
      is_visible: false,
      audio_status: "stopped",
    };

    setState((prev) => ({ ...prev, ...panicData }));

    // Send instant panic broadcast
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "PANIC_CLEAR",
        payload: {},
      });
    }

    persistState(panicData);
  }, [persistState]);

  // Loading view while verifying token
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400 font-medium">Cargando sala {room}...</p>
      </div>
    );
  }

  // Password Gate
  if (!token) {
    return (
      <PasswordGate
        room={room}
        onAuthenticated={(newToken) => setToken(newToken)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation & Status */}
      <RoomHeader
        room={room}
        isConnected={isConnected}
        onPanic={handlePanic}
      />

      {/* Main Control Panel Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 space-y-6">
        {/* Top: 16:9 OBS Live Canvas Preview */}
        <LivePreviewCanvas
          state={state}
          onPositionChange={(posX, posY) => broadcastChange({ pos_x: posX, pos_y: posY })}
          onQuickPosition={(posX, posY) => handleUpdate({ pos_x: posX, pos_y: posY })}
          onVisibilityToggle={() =>
            handleUpdate({
              is_visible: !state.is_visible,
              last_shown_at: !state.is_visible ? new Date().toISOString() : state.last_shown_at,
            })
          }
        />

        {/* Bottom Split: Left = Image/GIF Controls, Right = Audio Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Images & GIFs Column */}
          <ImageControls
            room={room}
            state={state}
            token={token}
            onUpdate={handleUpdate}
            onBroadcastChange={broadcastChange}
          />

          {/* Audio & Music Column */}
          <AudioControls
            room={room}
            state={state}
            token={token}
            onUpdate={handleUpdate}
            onBroadcastChange={broadcastChange}
          />
        </div>
      </main>
    </div>
  );
}
