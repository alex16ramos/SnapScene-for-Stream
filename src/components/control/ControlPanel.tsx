"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { OverlayState, OverlayLayer, SoundTrigger, DrawingLayer, DrawingStroke } from "@/types";
import {
  DEFAULT_OVERLAY_STATE,
  DEFAULT_DRAWING_LAYER,
  getLayersFromState,
  getDrawingFromState,
  serializeLayersToState,
  normalizeLayer,
  normalizeDrawing,
  strokeIntersectsCircle,
} from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PasswordGate } from "./PasswordGate";
import { RoomHeader } from "./RoomHeader";
import { LivePreviewCanvas } from "./LivePreviewCanvas";
import { ImageControls } from "./ImageControls";
import { AudioControls } from "./AudioControls";
import { TextControls } from "./TextControls";
import { DrawingControls } from "./DrawingControls";
import { WidgetControls } from "./WidgetControls";
import { ImageIcon, Music, Type, PenTool, Globe } from "lucide-react";
import { useI18n } from "@/components/AppProviders";

interface ControlPanelProps {
  room: string;
}

export function ControlPanel({ room }: ControlPanelProps) {
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [moderatorsCount, setModeratorsCount] = useState<number>(1);
  const [mediaVersion, setMediaVersion] = useState<number>(0);

  const [state, setState] = useState<OverlayState>({
    room_id: room,
    ...DEFAULT_OVERLAY_STATE,
    updated_at: new Date().toISOString(),
  });

  const [layers, setLayers] = useState<OverlayLayer[]>([]);
  const [drawing, setDrawing] = useState<DrawingLayer>(DEFAULT_DRAWING_LAYER);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"images" | "text" | "drawing" | "audio" | "widgets" | "both">("images");

  // Drawing tools state
  const [isDrawingModeActive, setIsDrawingModeActive] = useState<boolean>(false);
  const [drawingTool, setDrawingTool] = useState<"pencil" | "eraser">("pencil");
  const [strokeColor, setStrokeColor] = useState<string>("#EF4444");
  const [strokeWidth, setStrokeWidth] = useState<number>(8);
  const [strokeOpacity, setStrokeOpacity] = useState<number>(1.0);

  const drawingRef = useRef<DrawingLayer>(drawing);
  useEffect(() => {
    drawingRef.current = drawing;
  }, [drawing]);

  const layersRef = useRef<OverlayLayer[]>(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const broadcastDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const localDrawingTimeRef = useRef<number>(0);
  const clientIdRef = useRef<string>(
    `mod-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
  );

  useEffect(() => {
    return () => {
      if (broadcastDebounceTimerRef.current) {
        clearTimeout(broadcastDebounceTimerRef.current);
      }
    };
  }, []);

  // 1. Check Authentication on Mount
  useEffect(() => {
    async function checkAuth() {
      try {
        const cleanRoom = room.trim().toLowerCase();
        const savedToken = localStorage.getItem(`snapscene_auth_${cleanRoom}`);
        const res = await fetch(`/api/auth?room=${cleanRoom}`, {
          headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
        });
        const data = await res.json();
        if (data.authenticated) {
          const authToken = data.token || savedToken || "cookie-session";
          if (data.token) {
            localStorage.setItem(`snapscene_auth_${cleanRoom}`, data.token);
          }
          setToken(authToken);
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
          const initialLayers = getLayersFromState(data.state);
          setLayers(initialLayers);
          const initialDrawing = getDrawingFromState(data.state);
          setDrawing(initialDrawing);

          if (initialLayers.length > 0) {
            setSelectedLayerId((prev) => prev || initialLayers[0].id);
          }
        }
      }
    } catch {
      // Fallback
    }
  }, [room]);

  // Demo room automatic reset on session start and cleanup on close
  useEffect(() => {
    const cleanRoom = room.trim().toLowerCase();
    if (cleanRoom === "demo") {
      const isInitialized = typeof window !== "undefined" ? sessionStorage.getItem("snapscene_demo_initialized") : null;
      if (!isInitialized) {
        sessionStorage.setItem("snapscene_demo_initialized", "true");
        fetch("/api/room/demo?reset=true", { method: "POST" })
          .then(() => fetchRoomState())
          .catch(() => {});
      }

      const cleanupDemo = () => {
        sessionStorage.removeItem("snapscene_demo_initialized");
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          navigator.sendBeacon("/api/room/demo?reset=true");
        } else {
          fetch("/api/room/demo", { method: "DELETE", keepalive: true }).catch(() => {});
        }
      };

      window.addEventListener("beforeunload", cleanupDemo);
      return () => {
        window.removeEventListener("beforeunload", cleanupDemo);
      };
    }
  }, [room, fetchRoomState]);

  // Broadcast media library update helper
  const handleBroadcastMediaUpdate = useCallback(() => {
    setMediaVersion((v) => v + 1);
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "MEDIA_UPDATE",
        payload: { timestamp: Date.now() },
      });
    }
  }, []);

  // 3. Setup Realtime Channel (Synchronized across all active moderators & OBS)
  useEffect(() => {
    if (!token) return;

    fetchRoomState();

    const supabase = createClient();
    const cleanRoom = room.trim().toLowerCase();

    const channel = supabase
      .channel(`obs-overlay-${cleanRoom}`, {
        config: {
          broadcast: { self: false },
          presence: { key: clientIdRef.current },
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
            const updatedLayers = getLayersFromState(newState);
            setLayers(updatedLayers);
            // Protect local drawing from being overwritten by stale echo
            if (Date.now() - localDrawingTimeRef.current > 1500) {
              const updatedDrawing = getDrawingFromState(newState);
              drawingRef.current = updatedDrawing;
              setDrawing(updatedDrawing);
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "media_library",
          filter: `room_id=eq.${cleanRoom}`,
        },
        () => {
          // Instantly sync media changes from other moderators
          setMediaVersion((v) => v + 1);
        }
      )
      .on("broadcast", { event: "LAYERS_UPDATE" }, ({ payload }) => {
        // Synchronize layers when another moderator interacts with canvas
        if (payload && Array.isArray(payload.layers)) {
          const normalized = payload.layers.map((l: any, i: number) => normalizeLayer(l, i));
          setLayers(normalized);
        }
      })
      .on("broadcast", { event: "DRAWING_UPDATE" }, ({ payload }) => {
        // Synchronize drawing layer when another moderator draws
        if (payload && payload.drawing) {
          setDrawing(normalizeDrawing(payload.drawing));
        }
      })
      .on("broadcast", { event: "SOUND_TRIGGER" }, ({ payload }) => {
        // Synchronize sound status when another moderator plays audio
        if (payload) {
          setState((prev) => ({
            ...prev,
            audio_url: payload.url,
            audio_status: "playing",
            audio_volume: payload.volume ?? prev.audio_volume,
            audio_play_id: payload.timestamp ?? Date.now(),
          }));
        }
      })
      .on("broadcast", { event: "MEDIA_UPDATE" }, () => {
        setMediaVersion((v) => v + 1);
      })
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setLayers((prev) => prev.map((l) => ({ ...l, is_visible: false })));
        setDrawing((prev) => ({ ...prev, is_visible: false }));
        setState((prev) => ({
          ...prev,
          is_visible: false,
          audio_status: "stopped",
        }));
      })
      .on("broadcast", { event: "STOP_ALL_SOUNDS" }, () => {
        setState((prev) => ({
          ...prev,
          audio_status: "stopped",
        }));
      })
      .on("presence", { event: "sync" }, () => {
        const presenceState = channel.presenceState();
        const count = Object.keys(presenceState).length;
        setModeratorsCount(Math.max(1, count));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setIsConnected(true);
          try {
            await channel.track({ online_at: new Date().toISOString() });
          } catch {
            // Safe fallback
          }
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room, token, fetchRoomState]);

  // 4. Persist to API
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

  // 5. Broadcast & Persist Layers
  const broadcastAndPersistLayers = useCallback(
    (newLayers: OverlayLayer[]) => {
      layersRef.current = newLayers;
      const statePayload = serializeLayersToState(newLayers, drawingRef.current);

      setState((prev) => ({
        ...prev,
        ...statePayload,
      }));

      // Broadcast instant layers update to OBS & peer moderators
      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "LAYERS_UPDATE",
          payload: { layers: newLayers },
        });
      }

      // Debounce persistent write to Supabase
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        persistState(statePayload);
      }, 350);
    },
    [persistState]
  );

  // 6. Broadcast & Persist Drawing Layer
  const broadcastAndPersistDrawing = useCallback(
    (newDrawing: DrawingLayer) => {
      localDrawingTimeRef.current = Date.now();
      drawingRef.current = newDrawing;
      setDrawing(newDrawing);
      const statePayload = serializeLayersToState(layersRef.current, newDrawing);

      setState((prev) => ({
        ...prev,
        ...statePayload,
      }));

      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "DRAWING_UPDATE",
          payload: { drawing: newDrawing },
        });
      }

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        persistState(statePayload);
      }, 350);
    },
    [persistState]
  );

  // 7. Layer actions: Add, Update, Remove, Toggle
  const handleAddLayer = useCallback(
    (media: { name: string; url: string }) => {
      setLayers((prevLayers) => {
        const existing = prevLayers.find(
          (l) => l.type === "image" && l.image_url && l.image_url === media.url
        );
        let updated: OverlayLayer[];
        if (existing) {
          updated = prevLayers.map((l) =>
            l.id === existing.id ? { ...l, is_visible: true } : l
          );
          setSelectedLayerId(existing.id);
        } else {
          const imageLayersCount = prevLayers.filter((l) => l.type !== "text" && l.type !== "widget").length;
          const newLayer: OverlayLayer = {
            id: `layer-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            name: `${t.common.imagePrefix} ${imageLayersCount + 1}`,
            type: "image",
            image_url: media.url,
            is_visible: false,
            is_locked: false,
            opacity: 1.0,
            scale: 1.0,
            scale_x: 1.0,
            scale_y: 1.0,
            pos_x: 50.0,
            pos_y: 50.0,
            auto_hide_seconds: 0,
            shown_at: Date.now(),
            z_index: prevLayers.length + 1,
          };
          updated = [...prevLayers, newLayer];
          setSelectedLayerId(newLayer.id);
        }
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [broadcastAndPersistLayers, t.common.imagePrefix]
  );

  // Add text layer (max 5)
  const handleAddTextLayer = useCallback(
    (customText?: string) => {
      setLayers((prevLayers) => {
        const textCount = prevLayers.filter((l) => l.type === "text").length;
        if (textCount >= 5) return prevLayers;

        const newLayer: OverlayLayer = {
          id: `text-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: `${t.common.textPrefix} ${textCount + 1}`,
          type: "text",
          image_url: "",
          text: customText || t.controlPanel.defaultTextContent,
          font_family: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
          font_size: 56,
          is_bold: false,
          text_color: "#FFFFFF",
          text_shadow_color: "#000000",
          text_shadow_blur: 6,
          line_height: 1.2,
          text_align: "center",
          bg_color: "transparent",
          is_visible: false,
          is_locked: false,
          opacity: 1.0,
          scale: 1.0,
          scale_x: 1.0,
          scale_y: 1.0,
          pos_x: 50.0,
          pos_y: 50.0,
          auto_hide_seconds: 0,
          shown_at: Date.now(),
          z_index: prevLayers.length + 10,
        };

        const updated = [...prevLayers, newLayer];
        setSelectedLayerId(newLayer.id);
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [broadcastAndPersistLayers]
  );

  // Add source capture iframe layer (max 5)
  const handleAddWidgetLayer = useCallback(
    (widget: { name: string; url: string }) => {
      setLayers((prevLayers) => {
        const widgetCount = prevLayers.filter((l) => l.type === "widget").length;
        if (widgetCount >= 5) return prevLayers;

        const newLayer: OverlayLayer = {
          id: `widget-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: widget.name || `Widget ${widgetCount + 1}`,
          type: "widget",
          image_url: "",
          widget_url: widget.url,
          widget_width: 420,
          widget_height: 600,
          widget_bg: "transparent",
          widget_blur: false,
          widget_radius: 12,
          widget_reload_id: 1,
          is_visible: false,
          is_locked: false,
          opacity: 1.0,
          scale: 1.0,
          scale_x: 1.0,
          scale_y: 1.0,
          pos_x: 50.0,
          pos_y: 50.0,
          auto_hide_seconds: 0,
          shown_at: Date.now(),
          z_index: prevLayers.length + 15,
        };

        const updated = [...prevLayers, newLayer];
        setSelectedLayerId(newLayer.id);
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [broadcastAndPersistLayers]
  );

  // Auto-switch tabs when selecting an item on the canvas overlay
  const handleSelectLayer = useCallback(
    (layerId: string | null) => {
      setSelectedLayerId(layerId);
      if (!layerId) return;
      const targetLayer = layersRef.current.find((l) => l.id === layerId);
      if (targetLayer) {
        if (targetLayer.type === "text") {
          setActiveTab("text");
          setIsDrawingModeActive(false);
        } else if (targetLayer.type === "widget") {
          setActiveTab("widgets");
          setIsDrawingModeActive(false);
        } else {
          setActiveTab("images");
          setIsDrawingModeActive(false);
        }
      }
    },
    []
  );

  const handleUpdateLayer = useCallback(
    (layerId: string, partial: Partial<OverlayLayer>, immediate = false) => {
      setLayers((prevLayers) => {
        const updated = prevLayers.map((l) =>
          l.id === layerId ? { ...l, ...partial } : l
        );

        // For text changes: live preview in canvas is updated immediately via setLayers!
        // Debounce broadcasting to OBS source & Supabase by 2 seconds
        if (partial.text !== undefined && !immediate) {
          if (broadcastDebounceTimerRef.current) {
            clearTimeout(broadcastDebounceTimerRef.current);
          }
          broadcastDebounceTimerRef.current = setTimeout(() => {
            broadcastAndPersistLayers(updated);
            broadcastDebounceTimerRef.current = null;
          }, 2000);
        } else {
          if (broadcastDebounceTimerRef.current) {
            clearTimeout(broadcastDebounceTimerRef.current);
            broadcastDebounceTimerRef.current = null;
          }
          broadcastAndPersistLayers(updated);
        }

        return updated;
      });
    },
    [broadcastAndPersistLayers]
  );

  const handleRemoveLayer = useCallback(
    (layerId: string) => {
      setLayers((prevLayers) => {
        const updated = prevLayers.filter((l) => l.id !== layerId);
        setSelectedLayerId((prevSelected) =>
          prevSelected === layerId ? (updated.length > 0 ? updated[0].id : null) : prevSelected
        );
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [broadcastAndPersistLayers]
  );

  const handleReorderLayers = useCallback(
    (newLayers: OverlayLayer[]) => {
      setLayers((prevLayers) => {
        // Guarantee no layers are lost even if a subset was passed
        const newLayerIds = new Set(newLayers.map((l) => l.id));
        const missing = prevLayers.filter((l) => !newLayerIds.has(l.id));
        const fullList = [...newLayers, ...missing];
        const updated = fullList.map((l, index) => ({
          ...l,
          z_index: (fullList.length - index) * 2,
        }));
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [broadcastAndPersistLayers]
  );

  const handleVisibilityToggle = useCallback(
    (layerId?: string) => {
      const targetId = layerId || selectedLayerId;
      if (!targetId) return;

      setLayers((prevLayers) => {
        const updated = prevLayers.map((l) =>
          l.id === targetId ? { ...l, is_visible: !l.is_visible } : l
        );
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [selectedLayerId, broadcastAndPersistLayers]
  );

  const handleLockToggle = useCallback(
    (layerId?: string) => {
      const targetId = layerId || selectedLayerId;
      if (!targetId) return;

      setLayers((prevLayers) => {
        const updated = prevLayers.map((l) =>
          l.id === targetId ? { ...l, is_locked: !l.is_locked } : l
        );
        broadcastAndPersistLayers(updated);
        return updated;
      });
    },
    [selectedLayerId, broadcastAndPersistLayers]
  );

  const handleQuickPosition = useCallback(
    (posX: number, posY: number) => {
      if (!selectedLayerId) return;
      const targetLayer = layersRef.current.find((l) => l.id === selectedLayerId);
      if (targetLayer?.is_locked) return;
      handleUpdateLayer(selectedLayerId, { pos_x: posX, pos_y: posY });
    },
    [selectedLayerId, handleUpdateLayer]
  );

  // 8. Drawing Handlers
  const handleAddDrawingStroke = useCallback(
    (stroke: DrawingStroke) => {
      const current = drawingRef.current;
      const updated: DrawingLayer = {
        ...current,
        strokes: [...(current.strokes || []), stroke],
      };
      drawingRef.current = updated;
      setDrawing(updated);
      broadcastAndPersistDrawing(updated);
    },
    [broadcastAndPersistDrawing]
  );

  const handleEraseDrawingAt = useCallback(
    (x: number, y: number, radius: number) => {
      const current = drawingRef.current;
      if (!current.strokes || current.strokes.length === 0) return;

      const remaining = current.strokes.filter((stroke) => {
        return !strokeIntersectsCircle(stroke, x, y, radius);
      });

      if (remaining.length !== current.strokes.length) {
        const updated = { ...current, strokes: remaining };
        drawingRef.current = updated;
        setDrawing(updated);
        broadcastAndPersistDrawing(updated);
      }
    },
    [broadcastAndPersistDrawing]
  );

  const handleEraseStrokeId = useCallback(
    (strokeId: string) => {
      const current = drawingRef.current;
      if (!current.strokes || current.strokes.length === 0) return;

      const remaining = current.strokes.filter((stroke) => stroke.id !== strokeId);
      if (remaining.length !== current.strokes.length) {
        const updated = { ...current, strokes: remaining };
        drawingRef.current = updated;
        setDrawing(updated);
        broadcastAndPersistDrawing(updated);
      }
    },
    [broadcastAndPersistDrawing]
  );

  const handleUndoStroke = useCallback(() => {
    const current = drawingRef.current;
    if (!current.strokes || current.strokes.length === 0) return;
    const updated: DrawingLayer = {
      ...current,
      strokes: current.strokes.slice(0, -1),
    };
    drawingRef.current = updated;
    setDrawing(updated);
    broadcastAndPersistDrawing(updated);
  }, [broadcastAndPersistDrawing]);

  const handleClearDrawing = useCallback(() => {
    const current = drawingRef.current;
    const updated: DrawingLayer = {
      ...current,
      strokes: [],
    };
    drawingRef.current = updated;
    setDrawing(updated);
    broadcastAndPersistDrawing(updated);
  }, [broadcastAndPersistDrawing]);

  const handleToggleDrawingVisibility = useCallback(() => {
    const current = drawingRef.current;
    const updated: DrawingLayer = {
      ...current,
      is_visible: !current.is_visible,
    };
    drawingRef.current = updated;
    setDrawing(updated);
    broadcastAndPersistDrawing(updated);
  }, [broadcastAndPersistDrawing]);

  // 9. Audio triggers & updates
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

  const handleBroadcastChange = useCallback(
    (partial: Partial<OverlayState>) => {
      setState((prev) => ({ ...prev, ...partial }));

      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "STATE_UPDATE",
          payload: partial,
        });
      }

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        persistState(partial);
      }, 350);
    },
    [persistState]
  );

  const handleTriggerSound = useCallback((sound: SoundTrigger) => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "SOUND_TRIGGER",
        payload: sound,
      });
    }
  }, []);

  const handleStopAllSounds = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "STOP_ALL_SOUNDS",
        payload: {},
      });
    }
    handleUpdate({ audio_status: "stopped" });
  }, [handleUpdate]);

  // 10. Panic Button
  const handlePanic = useCallback(() => {
    const clearedLayers = layers.map((l) => ({ ...l, is_visible: false }));
    setLayers(clearedLayers);
    const clearedDrawing = { ...drawing, is_visible: false };
    setDrawing(clearedDrawing);

    const panicData: Partial<OverlayState> = {
      ...serializeLayersToState(clearedLayers, clearedDrawing),
      is_visible: false,
      audio_status: "stopped",
    };

    setState((prev) => ({ ...prev, ...panicData }));

    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "PANIC_CLEAR",
        payload: {},
      });
      channelRef.current.send({
        type: "broadcast",
        event: "STOP_ALL_SOUNDS",
        payload: {},
      });
    }

    persistState(panicData);
  }, [layers, drawing, persistState]);

  if (isAuthChecking) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center space-y-3"
        style={{ backgroundColor: "var(--bg-base)" }}
      >
        <div
          className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
        />
        <p
          className="text-sm font-medium"
          style={{ color: "var(--text-body)" }}
        >
          {t.controlPanel.loadingRoom}
        </p>
      </div>
    );
  }

  if (!token) {
    return (
      <PasswordGate
        room={room}
        onAuthenticated={(newToken) => setToken(newToken)}
      />
    );
  }

  const imageLayers = layers.filter((l) => l.type !== "text" && l.type !== "widget");
  const textLayers = layers.filter((l) => l.type === "text");
  const widgetLayers = layers.filter((l) => l.type === "widget");

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      <RoomHeader
        room={room}
        isConnected={isConnected}
        moderatorsCount={moderatorsCount}
        onPanic={handlePanic}
      />

      {/* Main Workspace: Left Controls (Narrower: col-span-4) | Right Canvas (Much larger: col-span-8) */}
      <main className="flex-1 max-w-[1780px] w-full mx-auto p-3 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT SIDE: Compact Tool Panels (Col-Span-4, Scrollable) */}
          <div className="lg:col-span-4 space-y-3.5 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-1.5">
            {/* View Switcher Tabs: Imágenes, Textos, Fuente, Dibujo, Sonidos */}
            <div className="lux-card grid grid-cols-5 p-1.5 gap-1 text-xs font-semibold">
              <button
                onClick={() => {
                  setActiveTab("images");
                  setIsDrawingModeActive(false);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all"
                style={
                  activeTab === "images"
                    ? {
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                        boxShadow: "0 0 16px rgba(212, 160, 60, 0.16)",
                        fontWeight: 700,
                      }
                    : {
                        border: "1px solid transparent",
                        color: "var(--text-body)",
                      }
                }
              >
                <ImageIcon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-[11px]">{t.controlPanel.tabs.images}</span>
                {imageLayers.length > 0 && (
                  <span
                    className="absolute top-1 right-1 text-[10px] leading-none px-1.5 py-0.5 rounded-full"
                    style={{
                      fontFamily: "var(--font-mono)",
                      backgroundColor: "var(--bg-base)",
                      color: "var(--accent-bright)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {imageLayers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("text");
                  setIsDrawingModeActive(false);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all"
                style={
                  activeTab === "text"
                    ? {
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                        boxShadow: "0 0 16px rgba(212, 160, 60, 0.16)",
                        fontWeight: 700,
                      }
                    : {
                        border: "1px solid transparent",
                        color: "var(--text-body)",
                      }
                }
              >
                <Type className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-[11px]">{t.controlPanel.tabs.text}</span>
                {textLayers.length > 0 && (
                  <span
                    className="absolute top-1 right-1 text-[10px] leading-none px-1.5 py-0.5 rounded-full"
                    style={{
                      fontFamily: "var(--font-mono)",
                      backgroundColor: "var(--bg-base)",
                      color: "var(--accent-bright)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {textLayers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("widgets");
                  setIsDrawingModeActive(false);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all"
                style={
                  activeTab === "widgets"
                    ? {
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                        boxShadow: "0 0 16px rgba(212, 160, 60, 0.16)",
                        fontWeight: 700,
                      }
                    : {
                        border: "1px solid transparent",
                        color: "var(--text-body)",
                      }
                }
              >
                <Globe className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-[11px]">{t.controlPanel.tabs.widgets}</span>
                {widgetLayers.length > 0 && (
                  <span
                    className="absolute top-1 right-1 text-[10px] leading-none px-1.5 py-0.5 rounded-full"
                    style={{
                      fontFamily: "var(--font-mono)",
                      backgroundColor: "var(--bg-base)",
                      color: "var(--accent-bright)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {widgetLayers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("drawing");
                  setIsDrawingModeActive(true);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all"
                style={
                  activeTab === "drawing"
                    ? {
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                        boxShadow: "0 0 16px rgba(212, 160, 60, 0.16)",
                        fontWeight: 700,
                      }
                    : {
                        border: "1px solid transparent",
                        color: "var(--text-body)",
                      }
                }
              >
                <PenTool className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-[11px]">{t.controlPanel.tabs.drawing}</span>
                {drawing.strokes.length > 0 && (
                  <span
                    className="absolute top-1 right-1 text-[10px] leading-none px-1.5 py-0.5 rounded-full"
                    style={{
                      fontFamily: "var(--font-mono)",
                      backgroundColor: "var(--bg-base)",
                      color: "var(--accent-bright)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {drawing.strokes.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("audio");
                  setIsDrawingModeActive(false);
                }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all"
                style={
                  activeTab === "audio"
                    ? {
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                        boxShadow: "0 0 16px rgba(212, 160, 60, 0.16)",
                        fontWeight: 700,
                      }
                    : {
                        border: "1px solid transparent",
                        color: "var(--text-body)",
                      }
                }
              >
                <Music className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-[11px]">{t.controlPanel.tabs.audio}</span>
              </button>
            </div>

            {/* Image Controls Panel */}
            {activeTab === "images" && (
              <ImageControls
                room={room}
                state={state}
                layers={layers}
                selectedLayerId={selectedLayerId}
                token={token}
                mediaVersion={mediaVersion}
                onMediaChanged={handleBroadcastMediaUpdate}
                onSelectLayer={setSelectedLayerId}
                onAddLayer={handleAddLayer}
                onUpdateLayer={handleUpdateLayer}
                onRemoveLayer={handleRemoveLayer}
                onReorderLayers={handleReorderLayers}
                onBroadcastChange={handleBroadcastChange}
              />
            )}

            {/* Text Controls Panel (Max 5 Text Boxes) */}
            {activeTab === "text" && (
              <TextControls
                layers={layers}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onAddTextLayer={handleAddTextLayer}
                onUpdateLayer={handleUpdateLayer}
                onRemoveLayer={handleRemoveLayer}
                onReorderLayers={handleReorderLayers}
              />
            )}

            {/* Source Capture Controls Panel (Max 5 Sources) */}
            {activeTab === "widgets" && (
              <WidgetControls
                layers={layers}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onAddWidgetLayer={handleAddWidgetLayer}
                onUpdateLayer={handleUpdateLayer}
                onRemoveLayer={handleRemoveLayer}
                onReorderLayers={handleReorderLayers}
              />
            )}

            {/* Drawing Controls Panel (Single Drawing Layer) */}
            {activeTab === "drawing" && (
              <DrawingControls
                drawing={drawing}
                isDrawingModeActive={isDrawingModeActive}
                activeTool={drawingTool}
                strokeColor={strokeColor}
                strokeWidth={strokeWidth}
                strokeOpacity={strokeOpacity}
                onToggleDrawingMode={setIsDrawingModeActive}
                onChangeTool={setDrawingTool}
                onChangeColor={setStrokeColor}
                onChangeWidth={setStrokeWidth}
                onChangeOpacity={setStrokeOpacity}
                onUndoStroke={handleUndoStroke}
                onClearDrawing={handleClearDrawing}
                onToggleVisibility={handleToggleDrawingVisibility}
                onUpdateDrawingLayer={(partial) => {
                  const updated = { ...drawing, ...partial };
                  broadcastAndPersistDrawing(updated);
                }}
              />
            )}

            {/* Audio Controls Panel */}
            {activeTab === "audio" && (
              <AudioControls
                room={room}
                state={state}
                token={token}
                mediaVersion={mediaVersion}
                onMediaChanged={handleBroadcastMediaUpdate}
                onUpdate={handleUpdate}
                onBroadcastChange={handleBroadcastChange}
                onTriggerSound={handleTriggerSound}
                onStopAllSounds={handleStopAllSounds}
              />
            )}
          </div>

          {/* RIGHT SIDE: Large 16:9 OBS Live Canvas (Col-Span-8, Sticky) */}
          <div className="lg:col-span-8 lg:sticky lg:top-16 space-y-4">
            <LivePreviewCanvas
              state={state}
              layers={layers}
              selectedLayerId={selectedLayerId}
              drawing={drawing}
              isDrawingModeActive={isDrawingModeActive}
              activeDrawingTool={drawingTool}
              strokeColor={strokeColor}
              strokeWidth={strokeWidth}
              strokeOpacity={strokeOpacity}
              onSelectLayer={handleSelectLayer}
              onUpdateLayer={handleUpdateLayer}
              onQuickPosition={handleQuickPosition}
              onVisibilityToggle={handleVisibilityToggle}
              onLockToggle={handleLockToggle}
              onDeleteLayer={handleRemoveLayer}
              onAddDrawingStroke={handleAddDrawingStroke}
              onEraseDrawingAt={handleEraseDrawingAt}
              onEraseStrokeId={handleEraseStrokeId}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
