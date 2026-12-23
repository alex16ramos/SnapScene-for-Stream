"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Type,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Bold,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sparkles,
  Sliders,
  RotateCcw,
  Palette,
  Clock,
  ChevronUp,
  ChevronDown,
  Lock,
  Unlock,
} from "lucide-react";
import { OverlayLayer } from "@/types";

interface TextControlsProps {
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onAddTextLayer: (customText?: string) => void;
  onUpdateLayer: (layerId: string, partial: Partial<OverlayLayer>, immediate?: boolean) => void;
  onRemoveLayer: (layerId: string) => void;
  onReorderLayers?: (newLayers: OverlayLayer[]) => void;
}

const MAX_TEXT_BOXES = 5;

const FONT_FAMILIES = [
  { label: "Impact (Clásico Stream)", value: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif" },
  { label: "Inter / Sans-Serif", value: "'Inter', system-ui, -apple-system, sans-serif" },
  { label: "Arial Black", value: "'Arial Black', 'Arial Bold', Gadget, sans-serif" },
  { label: "Roboto / Moderno", value: "'Roboto', sans-serif" },
  { label: "Montserrat", value: "'Montserrat', sans-serif" },
  { label: "Bebas Neue", value: "'Bebas Neue', Impact, sans-serif" },
  { label: "Georgia (Elegante)", value: "Georgia, 'Times New Roman', serif" },
  { label: "Comic Sans MS (Divertido)", value: "'Comic Sans MS', 'Comic Neue', cursive" },
  { label: "Courier New (Retro Monospace)", value: "'Courier New', Courier, monospace" },
  { label: "Pacifico (Manuscrita)", value: "'Pacifico', cursive" },
];

const PRESET_COLORS = [
  "#FFFFFF",
  "#FACC15",
  "#EF4444",
  "#3B82F6",
  "#10B981",
  "#EC4899",
  "#A855F7",
  "#000000",
];

const PRESET_BG_COLORS = [
  { label: "Transparente", value: "transparent" },
  { label: "Cristal Oscuro", value: "rgba(0, 0, 0, 0.65)" },
  { label: "Negro Sólido", value: "#000000" },
  { label: "Índigo Stream", value: "rgba(79, 70, 229, 0.8)" },
  { label: "Rojo Alerta", value: "rgba(220, 38, 38, 0.8)" },
];

const TIMER_OPTIONS = [
  { label: "Fijo", value: 0 },
  { label: "5s", value: 5 },
  { label: "10s", value: 10 },
  { label: "15s", value: 15 },
  { label: "30s", value: 30 },
];

export function TextControls({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddTextLayer,
  onUpdateLayer,
  onRemoveLayer,
  onReorderLayers,
}: TextControlsProps) {
  const textLayers = layers.filter((l) => l.type === "text");
  const activeLayer = layers.find((l) => l.id === selectedLayerId && l.type === "text") || null;

  // Local state for smooth typing
  const [localText, setLocalText] = useState<string>(activeLayer?.text || "");
  const [isPendingSync, setIsPendingSync] = useState(false);
  const syncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastActiveLayerIdRef = useRef<string | null>(activeLayer?.id || null);

  // Sync local text when switching layers or when activeLayer changes from outside
  useEffect(() => {
    if (activeLayer) {
      if (lastActiveLayerIdRef.current !== activeLayer.id) {
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        setLocalText(activeLayer.text || "");
        setIsPendingSync(false);
        lastActiveLayerIdRef.current = activeLayer.id;
      } else if (!isPendingSync && activeLayer.text !== localText) {
        setLocalText(activeLayer.text || "");
      }
    } else {
      lastActiveLayerIdRef.current = null;
    }
  }, [activeLayer?.id, activeLayer?.text, isPendingSync, localText]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const handleTextChange = (newVal: string) => {
    setLocalText(newVal);
    if (!activeLayer) return;

    setIsPendingSync(true);
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      setIsPendingSync(false);
    }, 2000);

    // Immediately updates the preview canvas so user sees modifications live.
    // ControlPanel debounces the broadcast/persist to OBS by 2 seconds.
    onUpdateLayer(activeLayer.id, { text: newVal });
  };

  const handleTextBlur = () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    setIsPendingSync(false);
    if (activeLayer) {
      // Force immediate flush to OBS on blur
      onUpdateLayer(activeLayer.id, { text: localText }, true);
    }
  };

  const handleMoveLayer = (idx: number, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onReorderLayers) return;
    const allIdx = layers.findIndex((l) => l.id === textLayers[idx].id);
    const targetIdx = direction === "up" ? allIdx - 1 : allIdx + 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;

    const newLayers = [...layers];
    const [moved] = newLayers.splice(allIdx, 1);
    newLayers.splice(targetIdx, 0, moved);
    onReorderLayers(newLayers);
  };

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
            <Type className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide" style={{ color: "var(--text-primary)" }}>
              Cuadros de Texto
            </h3>
          </div>
        </div>

        <span
          className="text-xs font-bold px-2.5 py-0.5 rounded-full"
          style={{
            fontFamily: "var(--font-mono)",
            backgroundColor: "var(--accent-subtle)",
            color: "var(--accent-bright)",
            border: "1px solid var(--border-accent)",
          }}
        >
          {textLayers.length}/{MAX_TEXT_BOXES}
        </span>
      </div>

      {/* Add Text Box Button */}
      <button
        onClick={() => onAddTextLayer()}
        disabled={textLayers.length >= MAX_TEXT_BOXES}
        className="btn btn-primary w-full py-2.5"
      >
        <Plus className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
        <span>
          {textLayers.length >= MAX_TEXT_BOXES
            ? `Límite alcanzado (${MAX_TEXT_BOXES}/${MAX_TEXT_BOXES})`
            : "Insertar Cuadro de Texto"}
        </span>
      </button>

      {/* List of Created Text Boxes */}
      {textLayers.length > 0 && (
        <div className="lux-subcard p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span style={{ color: "var(--text-primary)" }}>
              Cuadros de Texto ({textLayers.length})
            </span>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {textLayers.map((layer, idx) => {
              const isSelected = activeLayer?.id === layer.id;
              const displayText = layer.text ? layer.text.slice(0, 28) : `Texto ${idx + 1}`;

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition-all"
                  style={
                    isSelected
                      ? {
                          backgroundColor: "var(--accent-subtle)",
                          border: "1px solid var(--border-accent)",
                          color: "var(--text-primary)",
                          fontWeight: 600,
                        }
                      : {
                          backgroundColor: "var(--bg-card)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-body)",
                        }
                  }
                >
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: isSelected ? "var(--accent-bright)" : "var(--text-muted)" }}
                    />
                    <span className="truncate text-xs font-medium">
                      &quot;{displayText}&quot;
                    </span>
                  </div>

                  <div className="flex items-center space-x-1 flex-shrink-0">
                    <button
                      disabled={idx === 0}
                      onClick={(e) => handleMoveLayer(idx, "up", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title="Superponer al frente"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      disabled={idx === textLayers.length - 1}
                      onClick={(e) => handleMoveLayer(idx, "down", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title="Enviar atrás"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_locked: !layer.is_locked });
                      }}
                      className="p-1 rounded transition-colors"
                      style={{ color: layer.is_locked ? "var(--accent-bright)" : "var(--text-muted)" }}
                      title={
                        layer.is_locked
                          ? "Desfijar capa (permitir mover)"
                          : "Fijar capa (bloquear posición)"
                      }
                    >
                      {layer.is_locked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_visible: !layer.is_visible });
                      }}
                      className="p-1 rounded transition-colors"
                      style={{ color: layer.is_visible ? "var(--success)" : "var(--text-muted)" }}
                      title={layer.is_visible ? "Ocultar" : "Mostrar"}
                    >
                      {layer.is_visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveLayer(layer.id);
                      }}
                      className="p-1 rounded transition-colors hover:opacity-80"
                      style={{ color: "var(--danger)" }}
                      title="Eliminar cuadro de texto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Text Box Editor */}
      {activeLayer ? (
        <div
          className="lux-subcard p-3.5 space-y-3.5"
          style={{ borderColor: "var(--border-accent)" }}
        >
          <div
            className="flex items-center justify-between pb-2 text-xs"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div className="flex items-center space-x-1.5 font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              <Sliders className="w-4 h-4" style={{ color: "var(--accent)" }} />
              <span>Editar Cuadro de Texto</span>
            </div>
            <button
              onClick={() =>
                onUpdateLayer(activeLayer.id, {
                  font_size: 48,
                  is_bold: false,
                  text_color: "#FFFFFF",
                  text_shadow_color: "#000000",
                  text_shadow_blur: 4,
                  line_height: 1.2,
                  text_align: "center",
                  bg_color: "transparent",
                  opacity: 1.0,
                  scale: 1.0,
                })
              }
              className="text-xs flex items-center space-x-1 transition-opacity hover:opacity-80"
              style={{ color: "var(--text-body)" }}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restablecer</span>
            </button>
          </div>

          {/* Text Content Input */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <label style={{ color: "var(--text-primary)" }}>Contenido del Texto</label>
              {isPendingSync ? (
                <span
                  className="text-xs flex items-center space-x-1 animate-pulse"
                  style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}
                >
                  <span>Actualizando en 2s...</span>
                </span>
              ) : (
                <span
                  className="text-xs"
                  style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}
                >
                  Sincronizado
                </span>
              )}
            </div>
            <textarea
              rows={2}
              value={localText}
              onChange={(e) => handleTextChange(e.target.value)}
              onBlur={handleTextBlur}
              placeholder="Escribe el texto a mostrar en el directo..."
              className="w-full rounded-lg p-2.5 text-sm focus:outline-none resize-none font-medium"
              style={{
                backgroundColor: "var(--bg-base)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Font Family Selector */}
          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: "var(--text-body)" }}>
              Tipo de Fuente
            </label>
            <select
              value={activeLayer.font_family || FONT_FAMILIES[0].value}
              onChange={(e) => onUpdateLayer(activeLayer.id, { font_family: e.target.value })}
              className="w-full rounded-lg p-2 text-xs font-semibold focus:outline-none"
              style={{
                backgroundColor: "var(--bg-base)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.value} value={f.value} style={{ backgroundColor: "#161412" }}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* Bold, Alignment & Sizing Row */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {/* Bold Toggle */}
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: "var(--text-body)" }}>
                Negrita
              </label>
              <button
                type="button"
                onClick={() => onUpdateLayer(activeLayer.id, { is_bold: !activeLayer.is_bold })}
                className="w-full flex items-center justify-center space-x-1.5 py-1.5 rounded-lg text-xs font-bold transition-all"
                style={
                  activeLayer.is_bold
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
                <Bold className="w-3.5 h-3.5" />
                <span>{activeLayer.is_bold ? "Negrita Activada" : "Normal"}</span>
              </button>
            </div>

            {/* Alignment Segmented Control */}
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: "var(--text-body)" }}>
                Alineación
              </label>
              <div
                className="flex rounded-lg p-0.5"
                style={{ backgroundColor: "var(--bg-base)", border: "1px solid var(--border-subtle)" }}
              >
                <button
                  type="button"
                  onClick={() => onUpdateLayer(activeLayer.id, { text_align: "left" })}
                  className="flex-1 py-1 rounded flex justify-center transition-colors"
                  style={
                    activeLayer.text_align === "left"
                      ? { backgroundColor: "var(--accent-subtle)", color: "var(--accent-bright)" }
                      : { color: "var(--text-body)" }
                  }
                  title="Izquierda"
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(activeLayer.id, { text_align: "center" })}
                  className="flex-1 py-1 rounded flex justify-center transition-colors"
                  style={
                    activeLayer.text_align === "center" || !activeLayer.text_align
                      ? { backgroundColor: "var(--accent-subtle)", color: "var(--accent-bright)" }
                      : { color: "var(--text-body)" }
                  }
                  title="Centrado"
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(activeLayer.id, { text_align: "right" })}
                  className="flex-1 py-1 rounded flex justify-center transition-colors"
                  style={
                    activeLayer.text_align === "right"
                      ? { backgroundColor: "var(--accent-subtle)", color: "var(--accent-bright)" }
                      : { color: "var(--text-body)" }
                  }
                  title="Derecha"
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Font Size Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>Tamaño de Fuente</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {activeLayer.font_size || 48}px
              </span>
            </div>
            <input
              type="range"
              min="16"
              max="180"
              step="2"
              value={activeLayer.font_size || 48}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                onUpdateLayer(activeLayer.id, {
                  font_size: isNaN(val) ? 48 : val,
                  scale: 1.0,
                });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "#26221c" }}
            />
          </div>

          {/* Color & Shadow Pickers */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Text Color */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold flex items-center justify-between">
                <span style={{ color: "var(--text-body)" }}>Color</span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                  {activeLayer.text_color || "#FFFFFF"}
                </span>
              </label>
              <div className="flex items-center space-x-1.5">
                <input
                  type="color"
                  value={activeLayer.text_color || "#FFFFFF"}
                  onChange={(e) => onUpdateLayer(activeLayer.id, { text_color: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer bg-transparent"
                  style={{ border: "1px solid var(--border-medium)" }}
                />
                <div className="flex flex-wrap gap-1">
                  {PRESET_COLORS.slice(0, 4).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateLayer(activeLayer.id, { text_color: c })}
                      style={{ backgroundColor: c, border: "1px solid var(--border-medium)" }}
                      className="w-5 h-5 rounded shadow-sm"
                      title={c}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Shadow Color */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold flex items-center justify-between">
                <span style={{ color: "var(--text-body)" }}>Sombra</span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                  {activeLayer.text_shadow_color || "#000000"}
                </span>
              </label>
              <div className="flex items-center space-x-1.5">
                <input
                  type="color"
                  value={activeLayer.text_shadow_color || "#000000"}
                  onChange={(e) =>
                    onUpdateLayer(activeLayer.id, { text_shadow_color: e.target.value })
                  }
                  className="w-8 h-8 rounded cursor-pointer bg-transparent"
                  style={{ border: "1px solid var(--border-medium)" }}
                />
                <div className="flex flex-wrap gap-1">
                  {PRESET_COLORS.slice(4, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateLayer(activeLayer.id, { text_shadow_color: c })}
                      style={{ backgroundColor: c, border: "1px solid var(--border-medium)" }}
                      className="w-5 h-5 rounded shadow-sm"
                      title={c}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sombra Blur Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>Desenfoque de Sombra</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {activeLayer.text_shadow_blur ?? 4}px
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="25"
              step="1"
              value={activeLayer.text_shadow_blur ?? 4}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                onUpdateLayer(activeLayer.id, { text_shadow_blur: isNaN(val) ? 4 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "#26221c" }}
            />
          </div>

          {/* Interlineado Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>Interlineado</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {(activeLayer.line_height ?? 1.2).toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.8"
              max="2.2"
              step="0.05"
              value={activeLayer.line_height ?? 1.2}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateLayer(activeLayer.id, { line_height: isNaN(val) ? 1.2 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "#26221c" }}
            />
          </div>

          {/* Background Color Options */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold" style={{ color: "var(--text-body)" }}>
              Fondo de Caja
            </label>
            <div className="grid grid-cols-3 gap-1">
              {PRESET_BG_COLORS.map((bg) => {
                const active = (activeLayer.bg_color || "transparent") === bg.value;
                return (
                  <button
                    key={bg.label}
                    type="button"
                    onClick={() => onUpdateLayer(activeLayer.id, { bg_color: bg.value })}
                    className="py-1 px-1.5 rounded text-[11px] font-semibold truncate transition-all"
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
                    {bg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Hide Duration */}
          <div className="pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <div className="flex items-center justify-between mb-1.5 text-xs">
              <span className="flex items-center space-x-1 font-semibold" style={{ color: "var(--text-body)" }}>
                <Clock className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>Auto-Ocultar Texto:</span>
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {activeLayer.auto_hide_seconds ? `${activeLayer.auto_hide_seconds}s` : "Fijo"}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {TIMER_OPTIONS.map((opt) => {
                const active = (activeLayer.auto_hide_seconds || 0) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateLayer(activeLayer.id, { auto_hide_seconds: opt.value })}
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
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="p-4 rounded-xl text-center space-y-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px dashed var(--border-medium)",
          }}
        >
          <p className="text-xs font-medium" style={{ color: "var(--text-body)" }}>
            Ningún cuadro de texto seleccionado.
          </p>
        </div>
      )}
    </div>
  );
}
