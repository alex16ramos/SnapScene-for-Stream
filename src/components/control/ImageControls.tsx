"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  Link as LinkIcon,
  Sliders,
  Clock,
  Sparkles,
  RotateCcw,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Check,
} from "lucide-react";
import { OverlayState } from "@/types";

interface ImageControlsProps {
  room: string;
  state: OverlayState;
  token?: string;
  onUpdate: (partial: Partial<OverlayState>) => void;
  onBroadcastChange: (partial: Partial<OverlayState>) => void;
}

const PRESET_GIFS = [
  {
    name: "Pop Cat",
    url: "https://media.tenor.com/images/3f8217bb7dcfe47e1ccfef252f442f49/tenor.gif",
  },
  {
    name: "GG Party",
    url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
  },
  {
    name: "Confetti",
    url: "https://media.giphy.com/media/mFYTaY7GbloKNY5YDq/giphy.gif",
  },
  {
    name: "Kermit Typing",
    url: "https://media.giphy.com/media/9u1J84ZtCSlGnLaeKP/giphy.gif",
  },
  {
    name: "Nice Alert",
    url: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/giphy.gif",
  },
];

const TIMER_OPTIONS = [
  { label: "Manual (Fijo)", value: 0 },
  { label: "5 seg", value: 5 },
  { label: "10 seg", value: 10 },
  { label: "15 seg", value: 15 },
  { label: "30 seg", value: 30 },
  { label: "60 seg", value: 60 },
];

export function ImageControls({
  room,
  state,
  token,
  onUpdate,
  onBroadcastChange,
}: ImageControlsProps) {
  const [urlInput, setUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("room", room);
      formData.append("mediaType", "image");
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
        throw new Error(data.message || "Error al subir imagen");
      }

      onUpdate({
        image_url: data.url,
        is_visible: true,
        last_shown_at: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al subir archivo";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    onUpdate({
      image_url: urlInput.trim(),
      is_visible: true,
      last_shown_at: new Date().toISOString(),
    });
    setUrlInput("");
  };

  const resetTransforms = () => {
    onUpdate({
      opacity: 1.0,
      scale: 1.0,
      pos_x: 50.0,
      pos_y: 50.0,
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400 border border-indigo-500/20">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Imágenes & GIFs Animados
            </h3>
            <p className="text-xs text-slate-400">
              Subida directa a Supabase Storage o enlaces externos
            </p>
          </div>
        </div>

        {/* Big Show/Hide in OBS button */}
        <button
          onClick={() => {
            const nextVisibility = !state.is_visible;
            onUpdate({
              is_visible: nextVisibility,
              last_shown_at: nextVisibility ? new Date().toISOString() : state.last_shown_at,
            });
          }}
          disabled={!state.image_url}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
            state.is_visible
              ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 ring-2 ring-emerald-500/50"
              : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
          } disabled:opacity-40 disabled:pointer-events-none`}
        >
          {state.is_visible ? (
            <>
              <Eye className="w-4 h-4 animate-pulse" />
              <span>MOSTRANDO EN OBS</span>
            </>
          ) : (
            <>
              <EyeOff className="w-4 h-4 text-slate-400" />
              <span>MOSTRAR EN DIRECTO</span>
            </>
          )}
        </button>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileUpload(file);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
          isDraggingFile
            ? "border-indigo-500 bg-indigo-500/10"
            : "border-slate-800 hover:border-slate-700 bg-slate-950/50 hover:bg-slate-950"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileUpload(file);
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-300">
            {isUploading ? (
              <div className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-5 h-5 text-indigo-400" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-200">
              {isUploading
                ? "Subiendo archivo a Supabase Storage..."
                : "Haz clic o arrastra una imagen o GIF"}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              PNG, JPG, WEBP, GIF animado (hasta 50 MB)
            </p>
          </div>
        </div>
      </div>

      {uploadError && (
        <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-lg">
          {uploadError}
        </p>
      )}

      {/* External URL Input */}
      <form onSubmit={handleUrlSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="O pega una URL directa de imagen / GIF..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-9"
          />
          <LinkIcon className="absolute right-3 top-3 w-4 h-4 text-slate-500 pointer-events-none" />
        </div>
        <button
          type="submit"
          disabled={!urlInput.trim()}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition-colors"
        >
          Cargar
        </button>
      </form>

      {/* Preset GIFs for fast testing */}
      <div>
        <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-400 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Presets Rápidos para Pruebas:</span>
        </div>
        <div className="flex items-center space-x-2 overflow-x-auto pb-1">
          {PRESET_GIFS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => {
                onUpdate({
                  image_url: preset.url,
                  is_visible: true,
                  last_shown_at: new Date().toISOString(),
                });
              }}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 rounded-lg text-slate-300 hover:text-white text-xs transition-colors flex-shrink-0"
            >
              <span>{preset.name}</span>
              {state.image_url === preset.url && (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Hide Duration Selector */}
      <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-300">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>Temporizador de Auto-Ocultado</span>
          </div>
          <span className="text-[11px] text-slate-400">
            {state.auto_hide_seconds === 0
              ? "Permanente hasta ocultar"
              : `Se oculta a los ${state.auto_hide_seconds}s`}
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {TIMER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onUpdate({ auto_hide_seconds: opt.value })}
              className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-all text-center ${
                state.auto_hide_seconds === opt.value
                  ? "bg-indigo-600 text-white border-indigo-500 shadow-sm"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real-Time Sliders: Opacity, Scale, Position X, Position Y */}
      <div className="space-y-4 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
            <Sliders className="w-4 h-4 text-indigo-400" />
            <span>Transformaciones en Tiempo Real</span>
          </div>
          <button
            onClick={resetTransforms}
            className="flex items-center space-x-1 text-[11px] text-slate-400 hover:text-slate-200 p-1 rounded hover:bg-slate-800 transition-colors"
            title="Restablecer posición, escala y opacidad"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restablecer</span>
          </button>
        </div>

        {/* Opacity Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Opacidad</span>
            <span className="font-mono text-indigo-400 font-semibold">
              {Math.round(state.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={state.opacity}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onBroadcastChange({ opacity: val });
            }}
            onMouseUp={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ opacity: val });
            }}
            onTouchEnd={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ opacity: val });
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>

        {/* Scale Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Escala / Tamaño</span>
            <span className="font-mono text-indigo-400 font-semibold">
              {state.scale.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="3"
            step="0.05"
            value={state.scale}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onBroadcastChange({ scale: val });
            }}
            onMouseUp={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ scale: val });
            }}
            onTouchEnd={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ scale: val });
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>

        {/* Position X Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Posición Horizontal (X)</span>
            <span className="font-mono text-indigo-400 font-semibold">
              {state.pos_x.toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="0.5"
            value={state.pos_x}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onBroadcastChange({ pos_x: val });
            }}
            onMouseUp={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ pos_x: val });
            }}
            onTouchEnd={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ pos_x: val });
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>

        {/* Position Y Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-slate-300">Posición Vertical (Y)</span>
            <span className="font-mono text-indigo-400 font-semibold">
              {state.pos_y.toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="0.5"
            value={state.pos_y}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onBroadcastChange({ pos_y: val });
            }}
            onMouseUp={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ pos_y: val });
            }}
            onTouchEnd={(e) => {
              const val = parseFloat((e.target as HTMLInputElement).value);
              onUpdate({ pos_y: val });
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>
      </div>
    </div>
  );
}
