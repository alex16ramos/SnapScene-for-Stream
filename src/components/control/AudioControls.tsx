"use client";

import React, { useState, useRef } from "react";
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  Square,
  Repeat,
  Upload,
  Link as LinkIcon,
  Music,
  Radio,
  Zap,
} from "lucide-react";
import { OverlayState } from "@/types";

interface AudioControlsProps {
  room: string;
  state: OverlayState;
  token?: string;
  onUpdate: (partial: Partial<OverlayState>) => void;
  onBroadcastChange: (partial: Partial<OverlayState>) => void;
}

const PRESET_SOUNDS = [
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
  onUpdate,
  onBroadcastChange,
}: AudioControlsProps) {
  const [audioUrlInput, setAudioUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("room", room);
      formData.append("mediaType", "audio");
      formData.append("file", file);

      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch("/api/upload", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Error al subir audio");
      }

      onUpdate({
        audio_url: data.url,
        audio_status: "playing",
        audio_play_id: Date.now(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al subir audio";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioUrlInput.trim()) return;

    onUpdate({
      audio_url: audioUrlInput.trim(),
      audio_status: "playing",
      audio_play_id: Date.now(),
    });
    setAudioUrlInput("");
  };

  const playSound = (url?: string) => {
    onUpdate({
      audio_url: url || state.audio_url,
      audio_status: "playing",
      audio_play_id: Date.now(),
    });
  };

  const pauseSound = () => {
    onUpdate({ audio_status: "paused" });
  };

  const stopSound = () => {
    onUpdate({ audio_status: "stopped" });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/20">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Efectos de Sonido & Música
            </h3>
            <p className="text-xs text-slate-400">
              Reproducción sincronizada dentro de la fuente OBS
            </p>
          </div>
        </div>

        {/* Current status tag */}
        <span
          className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider border ${
            state.audio_status === "playing"
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
              : state.audio_status === "paused"
              ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
              : "bg-slate-800 text-slate-400 border-slate-700"
          }`}
        >
          {state.audio_status === "playing"
            ? "Sonando"
            : state.audio_status === "paused"
            ? "Pausado"
            : "Detenido"}
        </span>
      </div>

      {/* Main Playback Bar (Play / Pause / Stop / Loop) */}
      <div className="flex items-center justify-between flex-wrap gap-3 p-3 bg-slate-950/70 border border-slate-800 rounded-xl">
        <div className="flex items-center space-x-2">
          {/* Play / Re-trigger */}
          <button
            onClick={() => playSound()}
            disabled={!state.audio_url}
            className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-emerald-600/20 active:scale-95"
            title="Reproducir o re-disparar sonido en directo"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>Disparar / Play</span>
          </button>

          {/* Pause */}
          <button
            onClick={pauseSound}
            disabled={!state.audio_url || state.audio_status !== "playing"}
            className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg text-xs transition-colors"
            title="Pausar audio"
          >
            <Pause className="w-4 h-4 fill-slate-200" />
          </button>

          {/* Stop */}
          <button
            onClick={stopSound}
            disabled={!state.audio_url || state.audio_status === "stopped"}
            className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg text-xs transition-colors"
            title="Detener audio y reiniciar pista a 0s"
          >
            <Square className="w-4 h-4 fill-slate-200" />
          </button>
        </div>

        {/* Loop Toggle Switch */}
        <button
          onClick={() => onUpdate({ audio_loop: !state.audio_loop })}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
            state.audio_loop
              ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
              : "bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200"
          }`}
          title="Repetir audio en bucle infinito"
        >
          <Repeat className={`w-3.5 h-3.5 ${state.audio_loop ? "text-indigo-400" : ""}`} />
          <span>Bucle (Loop): {state.audio_loop ? "Activado" : "Desactivado"}</span>
        </button>
      </div>

      {/* Volume Slider */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-medium">
          <span className="flex items-center space-x-1.5 text-slate-300">
            {state.audio_volume === 0 ? (
              <VolumeX className="w-4 h-4 text-slate-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>Volumen OBS</span>
          </span>
          <span className="font-mono text-emerald-400 font-semibold">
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
          onMouseUp={(e) => {
            const val = parseFloat((e.target as HTMLInputElement).value);
            onUpdate({ audio_volume: val });
          }}
          onTouchEnd={(e) => {
            const val = parseFloat((e.target as HTMLInputElement).value);
            onUpdate({ audio_volume: val });
          }}
          className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
        />
      </div>

      {/* Soundboard Quick Presets */}
      <div>
        <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-400 mb-2">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>Soundboard Rápido (Efectos / Memes):</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PRESET_SOUNDS.map((sound) => (
            <button
              key={sound.name}
              onClick={() => playSound(sound.url)}
              className="flex items-center justify-between px-3 py-2 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 rounded-xl text-slate-200 hover:text-white text-xs font-medium transition-all group active:scale-95 text-left"
            >
              <span className="truncate">{sound.name}</span>
              <Play className="w-3 h-3 text-emerald-400 opacity-60 group-hover:opacity-100 flex-shrink-0 ml-1" />
            </button>
          ))}
        </div>
      </div>

      {/* Upload & URL Inputs */}
      <div className="pt-2 border-t border-slate-800 space-y-3">
        {/* Upload Custom Audio */}
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex-1 flex items-center justify-center space-x-2 py-2 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-xl text-xs font-medium border border-slate-700 transition-colors"
          >
            {isUploading ? (
              <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-4 h-4 text-emerald-400" />
            )}
            <span>
              {isUploading ? "Subiendo audio..." : "Subir archivo de audio (MP3, WAV, OGG)"}
            </span>
          </button>
        </div>

        {uploadError && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2 rounded-lg">
            {uploadError}
          </p>
        )}

        {/* Custom Audio URL */}
        <form onSubmit={handleUrlSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="url"
              value={audioUrlInput}
              onChange={(e) => setAudioUrlInput(e.target.value)}
              placeholder="O pega URL de archivo de sonido..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 pr-8"
            />
            <LinkIcon className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
          </div>
          <button
            type="submit"
            disabled={!audioUrlInput.trim()}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition-colors"
          >
            Disparar
          </button>
        </form>
      </div>
    </div>
  );
}
