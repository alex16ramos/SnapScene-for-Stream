"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { OverlayState, OverlayLayer, SoundTrigger } from "@/types";
import { DEFAULT_OVERLAY_STATE, getLayersFromState, normalizeLayer } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { OverlayAudio, OverlayAudioHandle } from "./OverlayAudio";

interface OverlayCanvasProps {
  room: string;
}

export function OverlayCanvas({ room }: OverlayCanvasProps) {
  const [state, setState] = useState<OverlayState>({
    room_id: room,
    ...DEFAULT_OVERLAY_STATE,
    updated_at: new Date().toISOString(),
  });

  const [activeLayers, setActiveLayers] = useState<OverlayLayer[]>([]);
  const layerTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const audioHandleRef = useRef<OverlayAudioHandle | null>(null);

  // Set html and body transparent classes & disable any browser zoom
  useEffect(() => {
    document.documentElement.classList.add("obs-overlay-html");
    document.body.classList.add("obs-overlay-body");

    // Block any accidental mouse-wheel or pinch-to-zoom in OBS browser source
    const preventZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    const preventTouchZoom = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", preventZoom, { passive: false });
    window.addEventListener("touchmove", preventTouchZoom, { passive: false });

    return () => {
      document.documentElement.classList.remove("obs-overlay-html");
      document.body.classList.remove("obs-overlay-body");
      window.removeEventListener("wheel", preventZoom);
      window.removeEventListener("touchmove", preventTouchZoom);
    };
  }, []);

  // Manage individual layer auto-hide timers
  const updateLayerTimers = useCallback((layers: OverlayLayer[]) => {
    layers.forEach((layer) => {
      if (layer.is_visible && layer.auto_hide_seconds && layer.auto_hide_seconds > 0) {
        if (layerTimersRef.current.has(layer.id)) {
          clearTimeout(layerTimersRef.current.get(layer.id));
        }

        const timer = setTimeout(() => {
          setActiveLayers((prev) =>
            prev.map((l) => (l.id === layer.id ? { ...l, is_visible: false } : l))
          );
          layerTimersRef.current.delete(layer.id);
        }, layer.auto_hide_seconds * 1000);

        layerTimersRef.current.set(layer.id, timer);
      } else if (!layer.is_visible && layerTimersRef.current.has(layer.id)) {
        clearTimeout(layerTimersRef.current.get(layer.id));
        layerTimersRef.current.delete(layer.id);
      }
    });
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
            const layers = getLayersFromState(data.state);
            setActiveLayers(layers);
            updateLayerTimers(layers);
          }
        }
      } catch {
        // Fallback or retry
      }
    }

    fetchInitialState();

    // 2. Realtime Channel Subscription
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
            const layers = getLayersFromState(newState);
            setActiveLayers(layers);
            updateLayerTimers(layers);
          }
        }
      )
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setActiveLayers((prev) => prev.map((l) => ({ ...l, is_visible: false })));
        setState((prev) => ({
          ...prev,
          is_visible: false,
          audio_status: "stopped",
        }));
        layerTimersRef.current.forEach((t) => clearTimeout(t));
        layerTimersRef.current.clear();
        if (audioHandleRef.current) {
          audioHandleRef.current.stopAll();
        }
      })
      .on("broadcast", { event: "STOP_ALL_SOUNDS" }, () => {
        setState((prev) => ({ ...prev, audio_status: "stopped" }));
        if (audioHandleRef.current) {
          audioHandleRef.current.stopAll();
        }
      })
      .on("broadcast", { event: "SOUND_TRIGGER" }, ({ payload }) => {
        if (payload && audioHandleRef.current) {
          audioHandleRef.current.triggerSound(payload as SoundTrigger);
        }
      })
      .on("broadcast", { event: "LAYERS_UPDATE" }, ({ payload }) => {
        if (payload && Array.isArray(payload.layers)) {
          const normalized = payload.layers.map((l: any, i: number) => normalizeLayer(l, i));
          setActiveLayers(normalized);
          updateLayerTimers(normalized);
        }
      })
      .on("broadcast", { event: "STATE_UPDATE" }, ({ payload }) => {
        if (payload) {
          setState((prev) => {
            const merged = { ...prev, ...payload };
            if (payload.layers) {
              setActiveLayers(payload.layers);
              updateLayerTimers(payload.layers);
            } else if (payload.image_url !== undefined) {
              const layers = getLayersFromState(merged);
              setActiveLayers(layers);
              updateLayerTimers(layers);
            }
            return merged;
          });
        }
      })
      .subscribe();

    return () => {
      layerTimersRef.current.forEach((t) => clearTimeout(t));
      layerTimersRef.current.clear();
      supabase.removeChannel(channel);
    };
  }, [room, updateLayerTimers]);

  return (
    <main
      id="obs-overlay-stage"
      className="fixed top-0 left-0 overflow-hidden pointer-events-none select-none"
      style={{
        backgroundColor: "transparent",
        width: "1920px",
        height: "1080px",
        maxWidth: "1920px",
        maxHeight: "1080px",
        margin: 0,
        padding: 0,
        boxSizing: "border-box",
        touchAction: "none",
      }}
    >
      {/* 1920x1080 Strict Coordinate Stage */}
      <div
        className="relative w-[1920px] h-[1080px] overflow-hidden"
        style={{ width: "1920px", height: "1080px" }}
      >
        {activeLayers.map((layer, index) => {
          if (!layer.is_visible || !layer.image_url) return null;

          const sx = (layer.scale ?? 1.0) * (layer.scale_x ?? 1.0);
          const sy = (layer.scale ?? 1.0) * (layer.scale_y ?? 1.0);

          return (
            <div
              key={layer.id || index}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 will-change-transform"
              style={{
                left: `${(layer.pos_x / 100) * 1920}px`,
                top: `${(layer.pos_y / 100) * 1080}px`,
                opacity: layer.opacity,
                transform: `translate(-50%, -50%) scale(${sx}, ${sy})`,
                transformOrigin: "center center",
                zIndex: layer.z_index || index + 1,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={layer.image_url}
                alt={layer.name || "Overlay Layer"}
                className="select-none drop-shadow-2xl"
                style={{
                  maxWidth: "1920px",
                  maxHeight: "1080px",
                  display: "block",
                }}
                loading="eager"
                decoding="async"
                draggable={false}
              />
            </div>
          );
        })}
      </div>

      {/* Polyphonic Sound & Music Player */}
      <OverlayAudio
        ref={audioHandleRef}
        audioUrl={state.audio_url}
        status={state.audio_status}
        volume={state.audio_volume}
        loop={state.audio_loop}
        playId={state.audio_play_id}
      />
    </main>
  );
}
