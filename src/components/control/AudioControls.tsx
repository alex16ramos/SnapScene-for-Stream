"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Volume2,
  VolumeX,
  Play,
  Square,
  Upload,
  Link as LinkIcon,
  Music,
  Zap,
  Trash2,
  FolderOpen,
  AlertCircle,
  Clock,
  ExternalLink,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { OverlayState, MediaItem, SoundTrigger } from "@/types";
import { extractMediaName, cleanSoundTitle } from "@/lib/utils";

interface AudioControlsProps {
  room: string;
  state: OverlayState;
  token?: string;
  mediaVersion?: number;
  onMediaChanged?: () => void;
  onUpdate: (partial: Partial<OverlayState>) => void;
  onBroadcastChange: (partial: Partial<OverlayState>) => void;
  onTriggerSound: (sound: SoundTrigger) => void;
  onStopAllSounds: () => void;
}

const MAX_AUDIO_LIMIT = 10;
const MAX_AUDIO_DURATION_SECONDS = 10.5; // Max 10s audio duration
const MAX_AUDIO_SIZE_BYTES = 512 * 1024; // 0.5 MB (512 KB)

const DEFAULT_PRESET_SOUNDS = [
  {
    name: "Airhorn MLG",
    url: "https://www.myinstants.com/media/sounds/mlg-airhorn.mp3",
  },
  {
    name: "Ba-Dum Tss",
    url: "https://www.myinstants.com/media/sounds/ba-dum-tss.mp3",
  },
  {
    name: "Victory Fanfare",
    url: "https://www.myinstants.com/media/sounds/final-fantasy-vii-victory-fanfare-1.mp3",
  },
  {
    name: "Notification Ding",
    url: "https://www.myinstants.com/media/sounds/discord-notification.mp3",
  },
  {
    name: "Sad Violin",
    url: "https://www.myinstants.com/media/sounds/sad-violin.mp3",
  },
];

export function AudioControls({
  room,
  state,
  token,
  mediaVersion,
  onMediaChanged,
  onUpdate,
  onBroadcastChange,
  onTriggerSound,
  onStopAllSounds,
}: AudioControlsProps) {
  const [savedSounds, setSavedSounds] = useState<MediaItem[]>([]);
  const [audioUrlInput, setAudioUrlInput] = useState("");
  const [audioNameInput, setAudioNameInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline rename state
  const [editingSoundId, setEditingSoundId] = useState<string | null>(null);
  const [editingSoundName, setEditingSoundName] = useState<string>("");

  // Load saved sounds from API
  const loadSavedSounds = useCallback(async () => {
    try {
      const res = await fetch(`/api/media?room=${room}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.audios)) {
          setSavedSounds(data.audios);
        }
      }
    } catch {
      // Fallback
    }
  }, [room]);

  useEffect(() => {
    loadSavedSounds();
  }, [loadSavedSounds, mediaVersion]);

  // Trigger polyphonic sound (allows overlapping audio)
  const triggerPolyphonicSound = (url: string, name?: string) => {
    const soundData: SoundTrigger = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      url,
      volume: state.audio_volume,
      timestamp: Date.now(),
    };
    onTriggerSound(soundData);
  };

  // Upload local audio file with 10s duration and 3 MB limit
  const handleFileUpload = (file: File) => {
    setErrorMsg(null);

    if (savedSounds.length >= MAX_AUDIO_LIMIT) {
      setErrorMsg(`Límite alcanzado: Ya tienes ${MAX_AUDIO_LIMIT} sonidos en la botonera.`);
      return;
    }

    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      const sizeKB = Math.round(file.size / 1024);
      setErrorMsg(`El audio pesa ${sizeKB} KB. El máximo permitido es de 0.5 MB (500 KB).`);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const audioChecker = new Audio();
    audioChecker.src = objectUrl;

    audioChecker.onloadedmetadata = async () => {
      URL.revokeObjectURL(objectUrl);

      if (audioChecker.duration > MAX_AUDIO_DURATION_SECONDS) {
        setErrorMsg(
          `El audio dura ${audioChecker.duration.toFixed(1)}s. El máximo es de 10 segundos.`
        );
        return;
      }

      setIsUploading(true);

      try {
        const formData = new FormData();
        formData.append("room", room);
        formData.append("mediaType", "audio");
        formData.append("file", file);

        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch("/api/upload", {
          method: "POST",
          headers,
          body: formData,
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Error al subir audio");
        }

        if (data.item) {
          setSavedSounds((prev) => [data.item, ...prev].slice(0, MAX_AUDIO_LIMIT));
        } else {
          loadSavedSounds();
        }

        onMediaChanged?.();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Error al subir archivo";
        setErrorMsg(msg);
      } finally {
        setIsUploading(false);
      }
    };

    audioChecker.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg("Formato de audio no compatible o archivo dañado.");
    };
  };

  // Add external URL (with automatic MyInstants audio resolver)
  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioUrlInput.trim()) return;
    setErrorMsg(null);

    let targetUrl = audioUrlInput.trim();
    let targetName = audioNameInput.trim();

    // If it's a MyInstants URL, resolve the MP3 and clean button name
    if (targetUrl.includes("myinstants.com")) {
      try {
        const res = await fetch("/api/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: targetUrl }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.url) {
            targetUrl = data.url;
            if (!targetName && data.name) {
              targetName = cleanSoundTitle(data.name);
            }
          }
        }
      } catch {
        // Fallback to original URL
      }
    }

    if (targetName) {
      targetName = cleanSoundTitle(targetName);
    } else {
      targetName = `Sonido ${savedSounds.length + 1}`;
    }

    if (savedSounds.length < MAX_AUDIO_LIMIT) {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch("/api/media", {
          method: "POST",
          headers,
          body: JSON.stringify({
            room,
            name: targetName,
            url: targetUrl,
            mediaType: "audio",
          }),
        });

        const data = await res.json();
        if (data.success && data.item) {
          setSavedSounds((prev) => [data.item, ...prev].slice(0, MAX_AUDIO_LIMIT));
          onMediaChanged?.();
        }
      } catch {
        // Safe catch
      }
    }

    setAudioUrlInput("");
    setAudioNameInput("");
  };

  // Rename saved sound
  const handleSaveSoundRename = async (id: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = editingSoundName.trim();
    if (!cleanName) {
      setEditingSoundId(null);
      return;
    }

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch("/api/media", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ id, room, name: cleanName }),
      });

      if (res.ok) {
        setSavedSounds((prev) =>
          prev.map((item) => (item.id === id ? { ...item, name: cleanName } : item))
        );
        onMediaChanged?.();
      }
    } catch {
      // Safe catch
    } finally {
      setEditingSoundId(null);
    }
  };

  // Delete sound
  const handleDeleteSavedSound = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg(null);

    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/media?id=${id}&room=${room}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        setSavedSounds((prev) => prev.filter((s) => s.id !== id));
        onMediaChanged?.();
      }
    } catch {
      // Safe catch
    }
  };

  return (
    <div className="lux-card p-4 space-y-4">
      {/* Header */}
      <div
        className="flex items-center justify-between pb-2.5"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-center space-x-2.5">
          <div
            className="p-2 rounded-[10px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-accent)",
              color: "var(--accent-bright)",
            }}
          >
            <Music className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide" style={{ color: "var(--text-primary)" }}>
              Botonera Multisonido
            </h3>
          </div>
        </div>

        <button
          onClick={onStopAllSounds}
          className="btn btn-danger btn-sm px-2.5 py-1 text-xs"
          title="Silenciar todos los audios"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Detener</span>
        </button>
      </div>

      {errorMsg && (
        <div
          className="flex items-center space-x-1.5 text-xs p-2.5 rounded-xl"
          style={{
            backgroundColor: "rgba(212, 160, 60, 0.12)",
            border: "1px solid var(--border-accent)",
            color: "var(--accent-bright)",
          }}
        >
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Volume Slider */}
      <div className="lux-subcard p-3 space-y-2">
        <div className="flex justify-between items-center text-xs font-semibold">
          <span className="flex items-center space-x-1.5" style={{ color: "var(--text-primary)" }}>
            {state.audio_volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5" style={{ color: "var(--text-muted)" }} />
            ) : (
              <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
            )}
            <span>Volumen OBS</span>
          </span>
          <span
            className="font-semibold text-xs"
            style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}
          >
            {Math.round(state.audio_volume * 100)}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={state.audio_volume}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            onBroadcastChange({ audio_volume: val });
          }}
          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
          style={{ backgroundColor: "#26221c" }}
        />
      </div>

      {/* Saved Soundboard Buttons (10 max) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold">
          <div className="flex items-center space-x-1.5" style={{ color: "var(--text-primary)" }}>
            <FolderOpen className="w-4 h-4" style={{ color: "var(--accent)" }} />
            <span>Botonera ({savedSounds.length}/{MAX_AUDIO_LIMIT})</span>
          </div>
        </div>

        {savedSounds.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
            {savedSounds.map((sound) => {
              const isEditing = editingSoundId === sound.id;

              return (
                <div
                  key={sound.id}
                  onClick={() => {
                    if (!isEditing) triggerPolyphonicSound(sound.url, sound.name);
                  }}
                  className="group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-all active:scale-98"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {isEditing ? (
                    <div
                      className="flex-1 flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={editingSoundName}
                        onChange={(e) => setEditingSoundName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveSoundRename(sound.id);
                          if (e.key === "Escape") setEditingSoundId(null);
                        }}
                        autoFocus
                        className="w-full rounded px-1.5 py-0.5 text-xs focus:outline-none"
                        style={{
                          backgroundColor: "var(--bg-base)",
                          border: "1px solid var(--border-accent)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <button
                        onClick={() => handleSaveSoundRename(sound.id)}
                        className="p-1 rounded"
                        style={{ color: "var(--success)", backgroundColor: "var(--bg-base)" }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingSoundId(null)}
                        className="p-1 rounded"
                        style={{ color: "var(--text-body)", backgroundColor: "var(--bg-base)" }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center space-x-2 truncate">
                        <Play
                          className="w-3.5 h-3.5 flex-shrink-0"
                          style={{ color: "var(--accent-bright)", fill: "var(--accent-bright)" }}
                        />
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {sound.name}
                        </span>
                      </div>

                      <div className="flex items-center space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSoundId(sound.id);
                            setEditingSoundName(sound.name);
                          }}
                          className="p-1 rounded transition-colors"
                          style={{ color: "var(--accent-bright)" }}
                          title="Renombrar sonido"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteSavedSound(sound.id, e)}
                          className="p-1 rounded transition-colors"
                          style={{ color: "var(--danger)" }}
                          title="Eliminar sonido de la botonera"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-center py-3" style={{ color: "var(--text-muted)" }}>
            No tienes sonidos guardados aún.
          </p>
        )}
      </div>

      {/* Preset Sounds */}
      <div>
        <div className="flex items-center space-x-1.5 text-xs font-semibold mb-1.5" style={{ color: "var(--text-primary)" }}>
          <Zap className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
          <span>Presets Rápidos:</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {DEFAULT_PRESET_SOUNDS.map((sound) => (
            <button
              key={sound.name}
              onClick={() => triggerPolyphonicSound(sound.url, sound.name)}
              className="btn btn-secondary btn-sm justify-between px-2.5 py-1.5 text-xs truncate"
            >
              <span className="truncate">{sound.name}</span>
              <Play
                className="w-2.5 h-2.5 flex-shrink-0 ml-1"
                style={{ color: "var(--accent-bright)", fill: "var(--accent-bright)" }}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Upload Custom Audio & URL Section */}
      <div className="space-y-2 pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg"
            className="hidden"
            disabled={savedSounds.length >= MAX_AUDIO_LIMIT}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
          <button
            onClick={() => {
              if (savedSounds.length >= MAX_AUDIO_LIMIT) {
                setErrorMsg(`Límite de ${MAX_AUDIO_LIMIT} sonidos alcanzado.`);
                return;
              }
              fileInputRef.current?.click();
            }}
            disabled={isUploading || savedSounds.length >= MAX_AUDIO_LIMIT}
            className="btn btn-secondary btn-sm w-full py-2"
          >
            <Upload className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
            <span className="text-xs font-semibold">
              {isUploading ? "Subiendo..." : "Subir audio (máx. 10s y 0.5 MB)"}
            </span>
          </button>
        </div>

        {/* MyInstants Recommendation Banner */}
        <div
          className="flex items-center justify-between p-2 rounded-xl text-xs"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center space-x-2 truncate">
            <span
              className="text-xs font-bold px-1.5 py-0.5 rounded tracking-wider"
              style={{
                backgroundColor: "var(--accent-subtle)",
                color: "var(--accent-bright)",
                border: "1px solid var(--border-accent)",
                fontFamily: "var(--font-mono)",
              }}
            >
              MYINSTANTS
            </span>
            <span className="text-xs truncate" style={{ color: "var(--text-body)" }}>
              Pega cualquier link de botón de MyInstants
            </span>
          </div>
          <a
            href="https://www.myinstants.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm px-2.5 py-1 text-xs flex-shrink-0"
          >
            <span>Buscar Sonidos</span>
            <ExternalLink className="w-2.5 h-2.5" style={{ color: "var(--accent)" }} />
          </a>
        </div>

        {/* Custom Audio URL */}
        <form onSubmit={handleUrlSubmit} className="flex gap-1.5">
          <div className="relative flex-1">
            <input
              type="url"
              value={audioUrlInput}
              onChange={(e) => setAudioUrlInput(e.target.value)}
              placeholder="URL de sonido..."
              className="w-full rounded-[10px] px-2.5 py-1.5 text-xs focus:outline-none pr-7"
              style={{
                backgroundColor: "var(--bg-base)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            />
            <LinkIcon
              className="absolute right-2 top-2 w-3 h-3"
              style={{ color: "var(--text-muted)" }}
            />
          </div>
          <button
            type="submit"
            disabled={!audioUrlInput.trim()}
            className="btn btn-primary btn-sm px-3 py-1.5"
          >
            Cargar
          </button>
        </form>
      </div>
    </div>
  );
}
