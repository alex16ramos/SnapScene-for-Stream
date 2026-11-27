"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { OverlayState } from "@/types";
import { DEFAULT_OVERLAY_STATE } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { OverlayAudio } from "./OverlayAudio";

interface OverlayCanvasProps {
  room: string;
}

export function OverlayCanvas({ room }: OverlayCanvasProps) {
  const [state, setState] = useState<OverlayState>({
    room_id: room,
    ...DEFAULT_OVERLAY_STATE,
    updated_at: new Date().toISOString(),
  });

  const [isVisibleLocal, setIsVisibleLocal] = useState<boolean>(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Set body transparent class for OBS
  useEffect(() => {
    document.body.classList.add("obs-overlay-body");
    return () => {
      document.body.classList.remove("obs-overlay-body");
    };
  }, []);

  // Handle auto-hide timer
  const setupAutoHideTimer = useCallback((seconds: number) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (seconds > 0) {
      timerRef.current = setTimeout(() => {
        setIsVisibleLocal(false);
      }, seconds * 1000);
    }
  }, []);

  // Fetch initial state & setup Supabase Realtime subscriptions
  useEffect(() => {
    const supabase = createClient();
    const cleanRoom = room.trim().toLowerCase();

    // 1. Initial State Fetch
    async function fetchInitialState() {
      try {
        const res = await fetch(`/api/room/${cleanRoom}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.state) {
            setState(data.state);
            setIsVisibleLocal(data.state.is_visible);
            if (data.state.is_visible && data.state.auto_hide_seconds > 0) {
              setupAutoHideTimer(data.state.auto_hide_seconds);
            }
          }
        }
      } catch {
        // Fallback or retry
      }
    }

    fetchInitialState();

    // 2. Realtime Channel Subscription (Postgres Changes + Broadcast Events)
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
            const newState = payload.new as OverlayState;
            setState(newState);
            setIsVisibleLocal(newState.is_visible);

            if (newState.is_visible && newState.auto_hide_seconds > 0) {
              setupAutoHideTimer(newState.auto_hide_seconds);
            } else if (!newState.is_visible && timerRef.current) {
              clearTimeout(timerRef.current);
            }
          }
        }
      )
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setIsVisibleLocal(false);
        setState((prev) => ({
          ...prev,
          is_visible: false,
          audio_status: "stopped",
        }));
        if (timerRef.current) clearTimeout(timerRef.current);
      })
      .on("broadcast", { event: "STATE_UPDATE" }, ({ payload }) => {
        if (payload) {
          setState((prev) => {
            const merged = { ...prev, ...payload };
            if (payload.is_visible !== undefined) {
              setIsVisibleLocal(payload.is_visible);
              if (payload.is_visible && (payload.auto_hide_seconds ?? prev.auto_hide_seconds) > 0) {
                setupAutoHideTimer(payload.auto_hide_seconds ?? prev.auto_hide_seconds);
              }
            }
            return merged;
          });
        }
      })
      .subscribe();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      supabase.removeChannel(channel);
    };
  }, [room, setupAutoHideTimer]);

  const showImage = isVisibleLocal && !!state.image_url;

  return (
    <main
      className="relative w-screen h-screen overflow-hidden pointer-events-none select-none"
      style={{
        backgroundColor: "transparent",
        width: "100vw",
        height: "100vh",
      }}
    >
      {/* Active Overlay Image / GIF */}
      {showImage && state.image_url && (
        <div
          className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 ease-out will-change-transform"
          style={{
            left: `${state.pos_x}%`,
            top: `${state.pos_y}%`,
            opacity: state.opacity,
            transform: `translate(-50%, -50%) scale(${state.scale})`,
            transformOrigin: "center center",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={state.image_url}
            alt="OBS Stream Overlay"
            className="max-w-[90vw] max-h-[90vh] object-contain drop-shadow-2xl"
            loading="eager"
            decoding="async"
          />
        </div>
      )}

      {/* Background & SFX Audio Player */}
      <OverlayAudio
        audioUrl={state.audio_url}
        status={state.audio_status}
        volume={state.audio_volume}
        loop={state.audio_loop}
        playId={state.audio_play_id}
      />
    </main>
  );
}
