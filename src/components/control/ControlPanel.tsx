"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { OverlayState, OverlayLayer, SoundTrigger } from "@/types";
import {
  DEFAULT_OVERLAY_STATE,
  getLayersFromState,
  serializeLayersToState,
  normalizeLayer,
} from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PasswordGate } from "./PasswordGate";
import { RoomHeader } from "./RoomHeader";
import { LivePreviewCanvas } from "./LivePreviewCanvas";
import { ImageControls } from "./ImageControls";
import { AudioControls } from "./AudioControls";
import { ImageIcon, Music, LayoutGrid } from "lucide-react";

interface ControlPanelProps {
  room: string;
}

export function ControlPanel({ room }: ControlPanelProps) {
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
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"images" | "audio" | "both">("both");

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const clientIdRef = useRef<string>(
    `mod-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
  );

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
          const initialLayers = getLayersFromState(data.state);
          setLayers(initialLayers);
          if (initialLayers.length > 0) {
            setSelectedLayerId((prev) => prev || initialLayers[0].id);
          }
        }
      }
    } catch {
      // Fallback
    }
  }, [room]);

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
        // Instantly reload media list when another moderator adds/removes media
        setMediaVersion((v) => v + 1);
      })
      .on("broadcast", { event: "PANIC_CLEAR" }, () => {
        setLayers((prev) => prev.map((l) => ({ ...l, is_visible: false })));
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
      const statePayload = serializeLayersToState(newLayers);

      setState((prev) => ({
        ...prev,
        ...statePayload,
      }));

      // Broadcast instant layers update to OBS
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

  // 6. Layer actions: Add, Update, Remove, Toggle (using functional state updates)
  const handleAddLayer = useCallback(
    (media: { name: string; url: string }) => {
      setLayers((prevLayers) => {
        const existing = prevLayers.find((l) => l.image_url === media.url);
        let updated: OverlayLayer[];
        if (existing) {
          updated = prevLayers.map((l) =>
            l.id === existing.id ? { ...l, is_visible: true } : l
          );
          setSelectedLayerId(existing.id);
        } else {
          const newLayer: OverlayLayer = {
            id: `layer-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            name: media.name,
            image_url: media.url,
            is_visible: true,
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
    [broadcastAndPersistLayers]
  );

  const handleUpdateLayer = useCallback(
    (layerId: string, partial: Partial<OverlayLayer>) => {
      setLayers((prevLayers) => {
        const updated = prevLayers.map((l) =>
          l.id === layerId ? { ...l, ...partial } : l
        );
        broadcastAndPersistLayers(updated);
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
      // Reassign z_index according to stack order: top item in list gets highest z-index (front)
      const updated = newLayers.map((l, index) => ({
        ...l,
        z_index: (newLayers.length - index) * 10,
      }));
      setLayers(updated);
      broadcastAndPersistLayers(updated);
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

  const handleQuickPosition = useCallback(
    (posX: number, posY: number) => {
      if (!selectedLayerId) return;
      handleUpdateLayer(selectedLayerId, { pos_x: posX, pos_y: posY });
    },
    [selectedLayerId, handleUpdateLayer]
  );

  // 7. Audio triggers & updates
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

  // 8. Panic Button
  const handlePanic = useCallback(() => {
    const clearedLayers = layers.map((l) => ({ ...l, is_visible: false }));
    setLayers(clearedLayers);

    const panicData: Partial<OverlayState> = {
      ...serializeLayersToState(clearedLayers),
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
  }, [layers, persistState]);

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400 font-medium">Cargando sala {room}...</p>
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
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
          <div className="lg:col-span-4 space-y-3 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-1.5">
            {/* View Switcher Tabs (Imágenes / Sonidos / Ambos) */}
            <div className="flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setActiveTab("images")}
                className={`flex-1 flex items-center justify-center space-x-1.5 py-1.5 rounded-lg transition-all ${
                  activeTab === "images"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Imágenes</span>
                {layers.length > 0 && (
                  <span className="text-[10px] bg-slate-950/60 px-1.5 rounded-full font-mono">
                    {layers.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("audio")}
                className={`flex-1 flex items-center justify-center space-x-1.5 py-1.5 rounded-lg transition-all ${
                  activeTab === "audio"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>Sonidos</span>
              </button>

              <button
                onClick={() => setActiveTab("both")}
                className={`flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-lg transition-all ${
                  activeTab === "both"
                    ? "bg-slate-800 text-slate-200 shadow-sm border border-slate-700"
                    : "text-slate-400 hover:text-slate-200"
                }`}
                title="Mostrar ambos paneles"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="text-[11px]">Ambos</span>
              </button>
            </div>

            {/* Image Controls Panel */}
            {(activeTab === "images" || activeTab === "both") && (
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

            {/* Audio Controls Panel */}
            {(activeTab === "audio" || activeTab === "both") && (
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
              onSelectLayer={setSelectedLayerId}
              onUpdateLayer={handleUpdateLayer}
              onQuickPosition={handleQuickPosition}
              onVisibilityToggle={handleVisibilityToggle}
              onDeleteLayer={handleRemoveLayer}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
