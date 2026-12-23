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
    <div className="lux-card p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div
        className="flex items-center justify-between pb-3"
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
            <PenTool className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide" style={{ color: "var(--text-primary)" }}>
              Capa de Dibujo en Vivo
            </h3>
          </div>
        </div>

        <button
          onClick={onToggleVisibility}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
          style={
            drawing.is_visible
              ? {
                  backgroundColor: "rgba(61, 158, 92, 0.12)",
                  color: "var(--success)",
                  border: "1px solid rgba(61, 158, 92, 0.35)",
                }
              : {
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-body)",
                  border: "1px solid var(--border-subtle)",
                }
          }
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
        className="p-3 rounded-xl cursor-pointer transition-all flex items-center justify-between"
        style={
          isDrawingModeActive
            ? activeTool === "eraser"
              ? {
                  backgroundColor: "rgba(200, 56, 90, 0.15)",
                  border: "1px solid var(--danger)",
                  color: "var(--text-primary)",
                }
              : {
                  backgroundColor: "var(--accent-subtle)",
                  border: "1px solid var(--border-accent)",
                  color: "var(--text-primary)",
                }
            : {
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-body)",
              }
        }
      >
        <div className="flex items-center space-x-2.5">
          <div
            className={`w-2.5 h-2.5 rounded-full ${isDrawingModeActive ? "animate-ping" : ""}`}
            style={{
              backgroundColor: isDrawingModeActive
                ? activeTool === "eraser"
                  ? "var(--danger)"
                  : "var(--accent-bright)"
                : "var(--text-muted)",
            }}
          />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
              {isDrawingModeActive
                ? activeTool === "eraser"
                  ? "MODO BORRADOR ACTIVO"
                  : "MODO LÁPIZ ACTIVO"
                : "Modo Selección de Capas"}
            </p>
            <p className="text-[11px]" style={{ color: "var(--text-body)" }}>
              {isDrawingModeActive
                ? activeTool === "eraser"
                  ? "Arrastra sobre los trazos en el lienzo para borrarlos"
                  : "Haz clic y arrastra en el lienzo para dibujar"
                : "Haz clic para activar el dibujo sobre el lienzo"}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
          style={
            isDrawingModeActive
              ? activeTool === "eraser"
                ? { backgroundColor: "var(--danger)", color: "#fff" }
                : {
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-accent)",
                    color: "var(--accent-bright)",
                  }
              : {
                  backgroundColor: "var(--bg-card)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-body)",
                }
          }
        >
          {isDrawingModeActive
            ? activeTool === "eraser"
              ? "Borrando"
              : "Dibujando"
            : "Activar"}
        </button>
      </div>

      {/* Tools: Pencil vs Eraser */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            onChangeTool("pencil");
            onToggleDrawingMode(true);
          }}
          className="flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold transition-all"
          style={
            activeTool === "pencil" && isDrawingModeActive
              ? {
                  backgroundColor: "var(--accent-subtle)",
                  border: "1px solid var(--border-accent)",
                  color: "var(--accent-bright)",
                }
              : {
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-body)",
                }
          }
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
          className="flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-bold transition-all"
          style={
            activeTool === "eraser" && isDrawingModeActive
              ? {
                  backgroundColor: "rgba(200, 56, 90, 0.16)",
                  border: "1px solid var(--danger)",
                  color: "#f8dce2",
                }
              : {
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-body)",
                }
          }
        >
          <Eraser className="w-4 h-4" />
          <span>Borrador</span>
        </button>
      </div>

      {/* 16-Color Palette Grid */}
      <div className="lux-subcard p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center space-x-1.5">
            <Palette className="w-4 h-4" style={{ color: "var(--accent)" }} />
          </div>
          <span
            className="text-xs font-bold uppercase"
            style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}
          >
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
                style={{
                  backgroundColor: color.hex,
                  border: isSelected ? "2px solid var(--accent-bright)" : "1px solid rgba(255,248,230,0.16)",
                }}
                className={`w-full aspect-square max-w-[30px] mx-auto rounded-md flex items-center justify-center transition-all ${
                  isSelected ? "scale-110 shadow-lg z-10" : "hover:scale-105"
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
        <div
          className="flex items-center justify-between pt-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--text-body)" }}>
            Color personalizado:
          </span>
          <div className="flex items-center space-x-2">
            <label
              className="relative flex items-center justify-center w-9 h-9 rounded-xl overflow-hidden cursor-pointer shadow-md transition-all active:scale-95"
              style={{
                backgroundColor: strokeColor,
                border: "2px solid var(--border-accent)",
              }}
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
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}
            >
              {strokeColor}
            </span>
          </div>
        </div>
      </div>

      {/* Stroke Width Slider & Presets */}
      <div className="lux-subcard p-3 space-y-2">
        <div className="flex justify-between text-xs font-semibold">
          <span style={{ color: "var(--text-body)" }}>Grosor del Trazo</span>
          <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
            {strokeWidth}px
          </span>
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
          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
          style={{ backgroundColor: "#26221c" }}
        />

        <div className="grid grid-cols-4 gap-1 pt-1">
          {PRESET_WIDTHS.map((pw) => {
            const active = strokeWidth === pw.value;
            return (
              <button
                key={pw.value}
                type="button"
                onClick={() => onChangeWidth(pw.value)}
                className="py-1 text-xs font-semibold rounded transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: "var(--accent-subtle)",
                        border: "1px solid var(--border-accent)",
                        color: "var(--accent-bright)",
                      }
                    : {
                        backgroundColor: "var(--bg-card)",
                        border: "1px solid var(--border-subtle)",
                        color: "var(--text-body)",
                      }
                }
              >
                {pw.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stroke Opacity Slider */}
      <div className="lux-subcard p-3 space-y-1.5">
        <div className="flex justify-between text-xs font-semibold">
          <span style={{ color: "var(--text-body)" }}>Opacidad del Trazo</span>
          <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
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
          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
          style={{ backgroundColor: "#26221c" }}
        />
      </div>

      {/* Undo & Clear Actions */}
      <div className="grid grid-cols-2 gap-2 pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
        <button
          type="button"
          onClick={onUndoStroke}
          disabled={strokesCount === 0}
          className="btn btn-secondary btn-sm w-full"
          title="Deshacer el último trazo dibujado"
        >
          <Undo2 className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
          <span>Deshacer ({strokesCount})</span>
        </button>

        <button
          type="button"
          onClick={onClearDrawing}
          disabled={strokesCount === 0}
          className="btn btn-danger btn-sm w-full"
          title="Borrar todo el dibujo"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Limpiar Todo</span>
        </button>
      </div>
    </div>
  );
}
