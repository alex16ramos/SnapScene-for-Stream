"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import { Move, Eye, EyeOff, Maximize2, Crosshair, Volume2 } from "lucide-react";
import { OverlayState } from "@/types";

interface LivePreviewCanvasProps {
  state: OverlayState;
  onPositionChange: (posX: number, posY: number) => void;
  onQuickPosition: (posX: number, posY: number) => void;
  onVisibilityToggle: () => void;
}

export function LivePreviewCanvas({
  state,
  onPositionChange,
  onQuickPosition,
  onVisibilityToggle,
}: LivePreviewCanvasProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!state.image_url) return;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const clientX = e.clientX;
      const clientY = e.clientY;

      // Calculate percentage inside the 16:9 canvas
      let x = ((clientX - rect.left) / rect.width) * 100;
      let y = ((clientY - rect.top) / rect.height) * 100;

      // Clamp between 0% and 100%
      x = Math.max(0, Math.min(100, Math.round(x * 10) / 10));
      y = Math.max(0, Math.min(100, Math.round(y * 10) / 10));

      onPositionChange(x, y);
    },
    [isDragging, onPositionChange]
  );

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Safe ignore
      }
    }
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => setIsDragging(false);
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, []);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col">
      {/* Canvas Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
          <h2 className="text-sm font-bold text-white tracking-wide uppercase">
            Lienzo OBS 16:9 (Vista Previa en Vivo)
          </h2>
        </div>

        <div className="flex items-center space-x-2">
          {/* Audio Indicator */}
          {state.audio_status === "playing" && (
            <span className="flex items-center space-x-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full animate-pulse">
              <Volume2 className="w-3 h-3" />
              <span>Audio Reproduciendo ({Math.round(state.audio_volume * 100)}%)</span>
            </span>
          )}

          {/* Visibility Badge & Quick Toggle */}
          <button
            onClick={onVisibilityToggle}
            className={`flex items-center space-x-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all ${
              state.is_visible
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                : "bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200"
            }`}
          >
            {state.is_visible ? (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span>EN VIVO</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                <span>OCULTO</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 16:9 Canvas Simulation Container */}
      <div
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`relative w-full aspect-[16/9] bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-inner select-none ${
          isDragging ? "cursor-grabbing" : "cursor-crosshair"
        }`}
        style={{
          backgroundImage: `
            linear-gradient(45deg, #0f172a 25%, transparent 25%),
            linear-gradient(-45deg, #0f172a 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #0f172a 75%),
            linear-gradient(-45deg, transparent 75%, #0f172a 75%)
          `,
          backgroundSize: "20px 20px",
          backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
        }}
      >
        {/* Subtle Canvas Guidelines (Rule of Thirds & Center) */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-indigo-400/50 -translate-x-1/2" />
          <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-indigo-400/50 -translate-y-1/2" />
          <div className="absolute left-1/3 top-0 bottom-0 w-[1px] bg-slate-600/30 -translate-x-1/2" />
          <div className="absolute left-2/3 top-0 bottom-0 w-[1px] bg-slate-600/30 -translate-x-1/2" />
          <div className="absolute top-1/3 left-0 right-0 h-[1px] bg-slate-600/30 -translate-y-1/2" />
          <div className="absolute top-2/3 left-0 right-0 h-[1px] bg-slate-600/30 -translate-y-1/2" />
        </div>

        {/* Center Crosshair Indicator */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none text-slate-700">
          <Crosshair className="w-5 h-5 opacity-40" />
        </div>

        {/* Render Active Image / GIF */}
        {state.image_url ? (
          <div
            className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150 will-change-transform"
            style={{
              left: `${state.pos_x}%`,
              top: `${state.pos_y}%`,
              opacity: state.opacity,
              transform: `translate(-50%, -50%) scale(${state.scale})`,
              pointerEvents: "none",
            }}
          >
            {/* Outline highlight when dragging or visible */}
            <div
              className={`relative transition-all ${
                state.is_visible
                  ? "ring-2 ring-emerald-500/60 ring-offset-2 ring-offset-transparent shadow-2xl"
                  : "ring-1 ring-amber-500/40 opacity-70"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={state.image_url}
                alt="Preview Overlay"
                className="max-w-[400px] max-h-[220px] object-contain pointer-events-none"
                draggable={false}
              />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 pointer-events-none p-4 text-center">
            <Maximize2 className="w-8 h-8 mb-2 opacity-40 text-indigo-400" />
            <p className="text-xs font-medium">Ningún elemento seleccionado</p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Sube una imagen o pega un GIF desde el panel inferior
            </p>
          </div>
        )}

        {/* Drag Hint overlay */}
        {state.image_url && (
          <div className="absolute bottom-2 left-2 pointer-events-none bg-slate-900/80 backdrop-blur-sm border border-slate-800 text-[10px] text-slate-400 px-2 py-0.5 rounded flex items-center space-x-1">
            <Move className="w-3 h-3 text-indigo-400" />
            <span>Haz clic y arrastra para posicionar libremente</span>
          </div>
        )}

        {/* Current coordinates tag */}
        <div className="absolute bottom-2 right-2 pointer-events-none bg-slate-900/80 backdrop-blur-sm border border-slate-800 text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded">
          X: {state.pos_x}% | Y: {state.pos_y}% | Escala: {state.scale}x
        </div>
      </div>

      {/* Quick Position Snap Buttons */}
      <div className="mt-3 flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-800/80 text-xs">
        <span className="text-slate-400 text-[11px] font-medium">
          Alineación Rápida:
        </span>
        <div className="flex items-center space-x-1.5 flex-wrap">
          <button
            onClick={() => onQuickPosition(20, 20)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
          >
            Arriba-Izq
          </button>
          <button
            onClick={() => onQuickPosition(80, 20)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
          >
            Arriba-Der
          </button>
          <button
            onClick={() => onQuickPosition(50, 50)}
            className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/30 rounded text-[11px] font-bold transition-colors"
          >
            Centro
          </button>
          <button
            onClick={() => onQuickPosition(20, 80)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
          >
            Abajo-Izq
          </button>
          <button
            onClick={() => onQuickPosition(80, 80)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
          >
            Abajo-Der
          </button>
        </div>
      </div>
    </div>
  );
}
