"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { OverlayState, OverlayLayer, SoundTrigger, DrawingLayer } from "@/types";
import {
  DEFAULT_OVERLAY_STATE,
  DEFAULT_DRAWING_LAYER,
  getLayersFromState,
  getDrawingFromState,
  normalizeLayer,
  normalizeDrawing,
  getLayerZIndex,
} from "@/lib/utils";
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
  const [drawing, setDrawing] = useState<DrawingLayer>(DEFAULT_DRAWING_LAYER);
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
            const d = getDrawingFromState(data.state);
            setDrawing(d);
          }
        }
      } catch {
        // Fallback or retry
      }
    }

    fetchInitialState();

    // 2. Realtime Channel Subscription
    const channel = supabase
      .channel(`obs-overlay-${cleanRoom}`, {
        config: {
          broadcast: { self: false },
        },
      })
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
            const d = getDrawingFromState(newState);
            setDrawing(d);
          }
        }
      )
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setActiveLayers((prev) => prev.map((l) => ({ ...l, is_visible: false })));
        setDrawing((prev) => ({ ...prev, is_visible: false }));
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
      .on("broadcast", { event: "DRAWING_UPDATE" }, ({ payload }) => {
        if (payload && payload.drawing) {
          setDrawing(normalizeDrawing(payload.drawing));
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
            if (payload.drawing) {
              setDrawing(normalizeDrawing(payload.drawing));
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
          if (!layer.is_visible) return null;
          if (layer.type === "widget" && !layer.widget_url) return null;
          if (layer.type !== "text" && layer.type !== "widget" && !layer.image_url) return null;

          const sx = (layer.scale ?? 1.0) * (layer.scale_x ?? 1.0);
          const sy = (layer.scale ?? 1.0) * (layer.scale_y ?? 1.0);

          return (
            <div
              key={layer.id || index}
              className="absolute will-change-transform"
              style={{
                left: `${(layer.pos_x / 100) * 1920}px`,
                top: `${(layer.pos_y / 100) * 1080}px`,
                opacity: layer.opacity,
                transform: `translate(-50%, -50%) scale(${sx}, ${sy})`,
                transformOrigin: "center center",
                zIndex: getLayerZIndex(layer, index, false),
                width: "max-content",
                transition:
                  layer.type === "widget"
                    ? "left 0.2s ease-out, top 0.2s ease-out, transform 0.2s ease-out, opacity 0.2s ease-out"
                    : undefined,
              }}
            >
              {layer.type === "text" ? (
                <div
                  style={{
                    fontFamily: layer.font_family || "Impact, sans-serif",
                    fontSize: `${layer.font_size || 48}px`,
                    fontWeight: layer.is_bold ? "bold" : "normal",
                    color: layer.text_color || "#FFFFFF",
                    textShadow: layer.text_shadow_color
                      ? `0 0 ${layer.text_shadow_blur || 4}px ${layer.text_shadow_color}, 0 2px ${layer.text_shadow_blur || 4}px ${layer.text_shadow_color}`
                      : "none",
                    lineHeight: layer.line_height ?? 1.2,
                    textAlign: layer.text_align || "center",
                    backgroundColor: layer.bg_color || "transparent",
                    padding:
                      layer.bg_color && layer.bg_color !== "transparent"
                        ? "8px 16px"
                        : "4px 8px",
                    borderRadius: "8px",
                    whiteSpace: "pre-wrap",
                    width: "max-content",
                    display: "inline-block",
                  }}
                  className="select-none drop-shadow-2xl"
                >
                  {layer.text || ""}
                </div>
              ) : layer.type === "widget" ? (
                <div
                  style={{
                    width: `${layer.widget_width ?? 420}px`,
                    height: `${layer.widget_height ?? 600}px`,
                    backgroundColor: layer.widget_bg || "transparent",
                    backdropFilter: layer.widget_blur ? "blur(12px)" : undefined,
                    WebkitBackdropFilter: layer.widget_blur ? "blur(12px)" : undefined,
                    borderRadius: `${layer.widget_radius ?? 12}px`,
                    overflow: "hidden",
                    transition: "width 0.2s ease-out, height 0.2s ease-out",
                  }}
                >
                  <iframe
                    key={`${layer.id}-${layer.widget_reload_id || 1}`}
                    src={layer.widget_url}
                    title={layer.name || "Widget"}
                    allow="autoplay; encrypted-media"
                    className="w-full h-full border-0 bg-transparent select-none"
                    style={{ background: "transparent" }}
                  />
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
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
              )}
            </div>
          );
        })}

        {/* SVG Drawing Layer on 1920x1080 Stage */}
        {drawing.is_visible && drawing.strokes.length > 0 && (
          <svg
            className="absolute inset-0 w-[1920px] h-[1080px] pointer-events-none select-none"
            viewBox="0 0 1920 1080"
            style={{ opacity: drawing.opacity, zIndex: 900 }}
          >
            {drawing.strokes.map((stroke, idx) => {
              if (!stroke.points || stroke.points.length === 0) return null;
              const strokeKey = stroke.id ? `${stroke.id}-${idx}` : `stroke-${idx}`;
              if (stroke.points.length === 1) {
                const p = stroke.points[0];
                return (
                  <circle
                    key={strokeKey}
                    cx={p.x}
                    cy={p.y}
                    r={stroke.width / 2}
                    fill={stroke.color}
                    opacity={stroke.opacity}
                  />
                );
              }
              const d = stroke.points.reduce(
                (acc, pt, i) => `${acc} ${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`,
                ""
              );
              return (
                <path
                  key={strokeKey}
                  d={d}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth={stroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={stroke.opacity}
                />
              );
            })}
          </svg>
        )}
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
