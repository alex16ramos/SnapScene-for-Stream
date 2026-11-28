"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Volume2,
  VolumeX,
  Play,
  Square,
  Repeat,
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
import { extractMediaName } from "@/lib/utils";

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
const MAX_AUDIO_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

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
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      setErrorMsg(`El audio pesa ${sizeMB} MB. El máximo es de 3 MB.`);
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
        triggerPolyphonicSound(data.url, file.name);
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
              targetName = data.name;
            }
          }
        }
      } catch {
        // Fallback to original URL
      }
    }

    if (!targetName) {
      targetName = `Sonido ${savedSounds.length + 1}`;
    }

    triggerPolyphonicSound(targetUrl, targetName);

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
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/20">
            <Music className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white tracking-wide">
              Botonera Multisonido
            </h3>
            <p className="text-[11px] text-slate-400">
              Varios audios a la vez (máx. 10s)
            </p>
          </div>
        </div>

        <button
          onClick={onStopAllSounds}
          className="flex items-center space-x-1 px-2.5 py-1 bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40 rounded-lg text-xs font-medium transition-all active:scale-95"
          title="Silenciar todos los audios"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Detener</span>
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center space-x-1.5 text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/25 p-2 rounded-lg">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Volume Slider & Loop Toggle */}
      <div className="space-y-2 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
        <div className="flex justify-between items-center text-[11px] font-medium">
          <span className="flex items-center space-x-1 text-slate-300">
            {state.audio_volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>Volumen OBS</span>
          </span>
          <span className="font-mono text-emerald-400 font-semibold text-xs">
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
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
        />

        <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px]">
          <span className="text-slate-400 flex items-center space-x-1">
            <Clock className="w-3 h-3 text-indigo-400" />
            <span>Polifonía activa</span>
          </span>

          <button
            onClick={() => onUpdate({ audio_loop: !state.audio_loop })}
            className={`flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
              state.audio_loop
                ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                : "bg-slate-900 text-slate-400 border-slate-800"
            }`}
          >
            <Repeat className={`w-3 h-3 ${state.audio_loop ? "text-indigo-400" : ""}`} />
            <span>Bucle: {state.audio_loop ? "On" : "Off"}</span>
          </button>
        </div>
      </div>

      {/* Saved Soundboard Buttons (10 max) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold text-slate-300">
          <div className="flex items-center space-x-1.5">
            <FolderOpen className="w-4 h-4 text-emerald-400" />
            <span>Botonera ({savedSounds.length}/{MAX_AUDIO_LIMIT})</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">Clic para reproducir</span>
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
                  className="group flex items-center justify-between px-3 py-2 bg-slate-950/80 hover:bg-emerald-950/30 border border-slate-800 hover:border-emerald-500/40 rounded-xl cursor-pointer transition-all active:scale-98 shadow-sm"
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
                        className="w-full bg-slate-900 border border-emerald-500 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                      />
                      <button
                        onClick={() => handleSaveSoundRename(sound.id)}
                        className="p-1 text-emerald-400 hover:text-white bg-slate-900 rounded"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingSoundId(null)}
                        className="p-1 text-slate-400 hover:text-white bg-slate-900 rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center space-x-2 truncate">
                        <Play className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400 flex-shrink-0" />
                        <span className="text-xs font-semibold text-slate-200 truncate">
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
                          className="p-1 text-slate-400 hover:text-indigo-300 hover:bg-slate-800 rounded transition-colors"
                          title="Renombrar sonido"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteSavedSound(sound.id, e)}
                          className="p-1 text-slate-400 hover:text-white hover:bg-rose-600 rounded transition-colors"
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
          <p className="text-xs text-slate-500 text-center py-3">
            No tienes sonidos guardados aún.
          </p>
        )}
      </div>

      {/* Preset Sounds */}
      <div>
        <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-400 mb-1.5">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>Presets Rápidos:</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {DEFAULT_PRESET_SOUNDS.map((sound) => (
            <button
              key={sound.name}
              onClick={() => triggerPolyphonicSound(sound.url, sound.name)}
              className="flex items-center justify-between px-2.5 py-1.5 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 rounded-lg text-slate-200 text-xs font-medium transition-all truncate"
            >
              <span className="truncate">{sound.name}</span>
              <Play className="w-2.5 h-2.5 fill-emerald-400 text-emerald-400 flex-shrink-0 ml-1" />
            </button>
          ))}
        </div>
      </div>

      {/* Upload Custom Audio & URL Section */}
      <div className="space-y-2 pt-1 border-t border-slate-800">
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
            className={`w-full flex items-center justify-center space-x-1.5 py-2 px-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors ${
              savedSounds.length >= MAX_AUDIO_LIMIT ? "cursor-not-allowed" : ""
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px]">
              {isUploading ? "Subiendo..." : "Subir audio (máx. 10s y 3 MB)"}
            </span>
          </button>
        </div>

        {/* MyInstants Recommendation Banner */}
        <div className="flex items-center justify-between p-2 bg-gradient-to-r from-emerald-950/40 via-teal-950/30 to-slate-900 border border-emerald-500/30 rounded-xl text-xs">
          <div className="flex items-center space-x-2 truncate">
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 shadow-sm tracking-wider">
              MYINSTANTS
            </span>
            <span className="text-[11px] text-slate-300 truncate">
              Pega cualquier link de botón de MyInstants
            </span>
          </div>
          <a
            href="https://www.myinstants.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-1 text-[10px] font-bold text-emerald-300 hover:text-white px-2 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 transition-colors flex-shrink-0"
          >
            <span>Buscar Sonidos</span>
            <ExternalLink className="w-2.5 h-2.5" />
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
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 pr-7"
            />
            <LinkIcon className="absolute right-2 top-2 w-3 h-3 text-slate-500" />
          </div>
          <button
            type="submit"
            disabled={!audioUrlInput.trim()}
            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-xs font-semibold"
          >
            Disparar
          </button>
        </form>
      </div>
    </div>
  );
}
