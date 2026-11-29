"use client";

import React from "react";
import {
  PenTool,
  Eraser,
  Undo2,
  Trash2,
  Eye,
  EyeOff,
  Sliders,
  Check,
  Palette,
  Sparkles,
} from "lucide-react";
import { DrawingLayer, DrawingStroke } from "@/types";

interface DrawingControlsProps {
  drawing: DrawingLayer;
  isDrawingModeActive: boolean;
  activeTool: "pencil" | "eraser";
  strokeColor: string;
  strokeWidth: number;
  strokeOpacity: number;
  onToggleDrawingMode: (active: boolean) => void;
  onChangeTool: (tool: "pencil" | "eraser") => void;
  onChangeColor: (color: string) => void;
  onChangeWidth: (width: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onUndoStroke: () => void;
  onClearDrawing: () => void;
  onToggleVisibility: () => void;
  onUpdateDrawingLayer: (partial: Partial<DrawingLayer>) => void;
}

// 16-Color Palette
export const DRAWING_PALETTE_16 = [
  { name: "Blanco", hex: "#FFFFFF" },
  { name: "Negro", hex: "#000000" },
  { name: "Rojo", hex: "#EF4444" },
  { name: "Naranja", hex: "#F97316" },
  { name: "Ámbar", hex: "#F59E0B" },
  { name: "Amarillo", hex: "#EAB308" },
  { name: "Lima", hex: "#84CC16" },
  { name: "Esmeralda", hex: "#10B981" },
  { name: "Cian", hex: "#06B6D4" },
  { name: "Azul", hex: "#3B82F6" },
  { name: "Índigo", hex: "#6366F1" },
  { name: "Violeta", hex: "#8B5CF6" },
  { name: "Fucsia", hex: "#D946EF" },
  { name: "Rosa", hex: "#EC4899" },
  { name: "Carmesí", hex: "#F43F5E" },
  { name: "Gris", hex: "#94A3B8" },
];

const PRESET_WIDTHS = [
  { label: "Fino", value: 3 },
  { label: "Medio", value: 8 },
  { label: "Grueso", value: 16 },
  { label: "Marcador", value: 30 },
];

export function DrawingControls({
  drawing,
  isDrawingModeActive,
  activeTool,
  strokeColor,
  strokeWidth,
  strokeOpacity,
  onToggleDrawingMode,
  onChangeTool,
  onChangeColor,
  onChangeWidth,
  onChangeOpacity,
  onUndoStroke,
  onClearDrawing,
  onToggleVisibility,
  onUpdateDrawingLayer,
}: DrawingControlsProps) {
  const strokesCount = drawing.strokes?.length || 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-pink-500/10 rounded-xl text-pink-400 border border-pink-500/20">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Capa de Dibujo en Vivo
            </h3>
          </div>
        </div>

        <button
          onClick={onToggleVisibility}
          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
            drawing.is_visible
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
              : "bg-slate-800 text-slate-400 border-slate-700"
          }`}
          title={drawing.is_visible ? "Ocultar en OBS" : "Mostrar en OBS"}
        >
          {drawing.is_visible ? (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Visible</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              <span>Oculto</span>
            </>
          )}
        </button>
      </div>

      {/* Drawing Mode Switch Banner */}
      <div
        onClick={() => onToggleDrawingMode(!isDrawingModeActive)}
        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
          isDrawingModeActive
            ? activeTool === "eraser"
              ? "bg-rose-600/20 border-rose-500 text-white shadow-lg ring-1 ring-rose-500/40"
              : "bg-pink-600/20 border-pink-500 text-white shadow-lg ring-1 ring-pink-500/40"
            : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
        }`}
      >
        <div className="flex items-center space-x-2.5">
          <div
            className={`w-3 h-3 rounded-full ${
              isDrawingModeActive
                ? activeTool === "eraser"
                  ? "bg-rose-400 animate-ping"
                  : "bg-pink-400 animate-ping"
                : "bg-slate-600"
            }`}
          />
          <div>
            <p className="text-xs font-bold">
              {isDrawingModeActive
                ? activeTool === "eraser"
                  ? "MODO BORRADOR ACTIVO"
                  : "MODO LÁPIZ ACTIVO"
                : "Modo Selección de Capas"}
            </p>
            <p className="text-[11px] text-slate-400">
              {isDrawingModeActive
                ? activeTool === "eraser"
                  ? "Haz clic o arrastra sobre los trazos en el lienzo para borrarlos"
                  : "Haz clic y arrastra en el lienzo para dibujar"
                : "Haz clic para activar el dibujo sobre el lienzo"}
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            isDrawingModeActive
              ? activeTool === "eraser"
                ? "bg-rose-500 text-white shadow"
                : "bg-pink-500 text-white shadow"
              : "bg-slate-800 text-slate-300 hover:text-white"
          }`}
        >
          {isDrawingModeActive
            ? activeTool === "eraser"
              ? "Borrando"
              : "Dibujando"
            : "Activar"}
        </button>
      </div>

      {/* Tools: Pencil vs Eraser & Action buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            onChangeTool("pencil");
            onToggleDrawingMode(true);
          }}
          className={`flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTool === "pencil" && isDrawingModeActive
              ? "bg-indigo-600 text-white border-indigo-500 shadow-md ring-1 ring-indigo-400"
              : "bg-slate-950/80 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700"
          }`}
        >
          <PenTool className="w-4 h-4" />
          <span>Lápiz</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onChangeTool("eraser");
            onToggleDrawingMode(true);
          }}
          className={`flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTool === "eraser" && isDrawingModeActive
              ? "bg-rose-600 text-white border-rose-500 shadow-md ring-1 ring-rose-400"
              : "bg-slate-950/80 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700"
          }`}
        >
          <Eraser className="w-4 h-4" />
          <span>Borrador</span>
        </button>
      </div>

      {/* 16-Color Palette Grid */}
      <div className="space-y-2.5 p-3 bg-slate-950/70 rounded-xl border border-slate-800">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
          <div className="flex items-center space-x-1.5">
            <Palette className="w-4 h-4 text-pink-400" />
          </div>
          <span className="font-mono text-xs text-pink-400 font-bold uppercase">
            {strokeColor}
          </span>
        </div>

        <div className="grid grid-cols-8 gap-1.5">
          {DRAWING_PALETTE_16.map((color) => {
            const isSelected = strokeColor.toUpperCase() === color.hex.toUpperCase();

            return (
              <button
                key={color.hex}
                type="button"
                onClick={() => {
                  onChangeColor(color.hex);
                  if (activeTool === "eraser") onChangeTool("pencil");
                }}
                style={{ backgroundColor: color.hex }}
                className={`w-full aspect-square max-w-[32px] mx-auto rounded-md border flex items-center justify-center transition-all ${
                  isSelected
                    ? "border-white ring-2 ring-pink-500 scale-110 shadow-lg z-10"
                    : "border-slate-700/80 hover:scale-105"
                }`}
                title={color.name}
              >
                {isSelected && (
                  <Check
                    className={`w-3 h-3 ${
                      color.hex === "#FFFFFF" || color.hex === "#EAB308" || color.hex === "#84CC16"
                        ? "text-slate-950 font-black"
                        : "text-white font-black"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Color Picker */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
          <span className="text-slate-300 text-xs font-medium">Color personalizado:</span>
          <div className="flex items-center space-x-2">
            <label
              className="relative flex items-center justify-center w-9 h-9 rounded-xl border-2 border-slate-600 hover:border-pink-500 overflow-hidden cursor-pointer shadow-md transition-all active:scale-95"
              style={{ backgroundColor: strokeColor }}
              title="Seleccionar color personalizado"
            >
              <input
                type="color"
                value={strokeColor}
                onChange={(e) => {
                  onChangeColor(e.target.value);
                  if (activeTool === "eraser") onChangeTool("pencil");
                }}
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              />
            </label>
            <span className="font-mono text-slate-200 text-xs font-bold uppercase tracking-wider">
              {strokeColor}
            </span>
          </div>
        </div>
      </div>

      {/* Stroke Width Slider & Presets */}
      <div className="space-y-2 p-3 bg-slate-950/70 rounded-xl border border-slate-800">
        <div className="flex justify-between text-xs font-semibold text-slate-300">
          <span>Grosor del Trazo</span>
          <span className="font-mono text-pink-400">{strokeWidth}px</span>
        </div>

        <input
          type="range"
          min="2"
          max="48"
          step="1"
          value={strokeWidth}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10);
            onChangeWidth(isNaN(val) ? 8 : val);
          }}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-500"
        />

        <div className="grid grid-cols-4 gap-1 pt-1">
          {PRESET_WIDTHS.map((pw) => (
            <button
              key={pw.value}
              type="button"
              onClick={() => onChangeWidth(pw.value)}
              className={`py-1 text-xs font-semibold rounded border transition-colors ${
                strokeWidth === pw.value
                  ? "bg-pink-600 text-white border-pink-500 shadow-sm"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white"
              }`}
            >
              {pw.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stroke Opacity Slider */}
      <div className="space-y-1.5 p-3 bg-slate-950/70 rounded-xl border border-slate-800">
        <div className="flex justify-between text-xs font-semibold text-slate-300">
          <span>Opacidad del Trazo</span>
          <span className="font-mono text-pink-400">
            {Math.round(strokeOpacity * 100)}%
          </span>
        </div>

        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={strokeOpacity}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            onChangeOpacity(isNaN(val) ? 1.0 : val);
          }}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-500"
        />
      </div>

      {/* Undo & Clear Actions */}
      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
        <button
          type="button"
          onClick={onUndoStroke}
          disabled={strokesCount === 0}
          className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-colors ${
            strokesCount === 0
              ? "bg-slate-950/40 text-slate-600 border-slate-800 cursor-not-allowed"
              : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700 hover:text-white"
          }`}
          title="Deshacer el último trazo dibujado"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Deshacer ({strokesCount})</span>
        </button>

        <button
          type="button"
          onClick={onClearDrawing}
          disabled={strokesCount === 0}
          className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-colors ${
            strokesCount === 0
              ? "bg-slate-950/40 text-slate-600 border-slate-800 cursor-not-allowed"
              : "bg-rose-950/30 hover:bg-rose-900/40 text-rose-300 border-rose-800/40 hover:text-rose-100"
          }`}
          title="Borrar todo el dibujo"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Limpiar Todo</span>
        </button>
      </div>
    </div>
  );
}
