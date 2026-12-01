"use client";

import React, { useState, useEffect } from "react";
import {
  Globe,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  Sliders,
  Link as LinkIcon,
  Maximize2,
  Gamepad2,
  MessageSquare,
  PanelBottom,
} from "lucide-react";
import { OverlayLayer } from "@/types";
import { sanitizeWidgetUrl, detectWidgetName } from "@/lib/utils";

interface WidgetControlsProps {
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onAddWidgetLayer: (widget: { name: string; url: string }) => void;
  onUpdateLayer: (layerId: string, partial: Partial<OverlayLayer>, immediate?: boolean) => void;
  onRemoveLayer: (layerId: string) => void;
  onReorderLayers?: (newLayers: OverlayLayer[]) => void;
}

const MAX_WIDGET_LAYERS = 5;

const WIDGET_BG_OPTIONS = [
  { label: "Ninguno", bg: "transparent", blur: false },
  { label: "Oscuro", bg: "rgba(0, 0, 0, 0.45)", blur: false },
  { label: "Cristal", bg: "rgba(15, 23, 42, 0.65)", blur: true },
  { label: "Sólido", bg: "rgba(2, 6, 23, 0.92)", blur: false },
];

export function WidgetControls({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddWidgetLayer,
  onUpdateLayer,
  onRemoveLayer,
  onReorderLayers,
}: WidgetControlsProps) {
  const [urlInput, setUrlInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const widgetLayers = layers.filter((l) => l.type === "widget");
  const activeLayer =
    layers.find((l) => l.id === selectedLayerId && l.type === "widget") || null;

  const [editUrl, setEditUrl] = useState("");
  const [editName, setEditName] = useState("");

  useEffect(() => {
    if (activeLayer) {
      setEditUrl(activeLayer.widget_url || "");
      setEditName(activeLayer.name || "");
    } else {
      setEditUrl("");
      setEditName("");
    }
  }, [activeLayer?.id, activeLayer?.widget_url, activeLayer?.name]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (widgetLayers.length >= MAX_WIDGET_LAYERS) {
      setErrorMsg(`Límite alcanzado: Máximo ${MAX_WIDGET_LAYERS} widgets simultáneos.`);
      return;
    }

    const cleanUrl = sanitizeWidgetUrl(urlInput);
    if (!cleanUrl) {
      setErrorMsg("Ingresa una URL válida que comience con https:// o http://");
      return;
    }

    const finalName =
      nameInput.trim() || detectWidgetName(cleanUrl, widgetLayers.length + 1);

    onAddWidgetLayer({ name: finalName, url: cleanUrl });
    setUrlInput("");
    setNameInput("");
  };

  const handleApplyEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLayer) return;
    setErrorMsg(null);

    const cleanUrl = sanitizeWidgetUrl(editUrl);
    if (!cleanUrl) {
      setErrorMsg("La URL del widget no es válida.");
      return;
    }

    onUpdateLayer(
      activeLayer.id,
      {
        widget_url: cleanUrl,
        name: editName.trim() || activeLayer.name,
        widget_reload_id: (activeLayer.widget_reload_id || 1) + 1,
      },
      true
    );
  };

  const handleMoveLayer = (idx: number, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onReorderLayers) return;
    const targetLayer = widgetLayers[idx];
    if (!targetLayer) return;

    const allIdx = layers.findIndex((l) => l.id === targetLayer.id);
    const targetIdx = direction === "up" ? allIdx - 1 : allIdx + 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;

    const newLayers = [...layers];
    const [moved] = newLayers.splice(allIdx, 1);
    newLayers.splice(targetIdx, 0, moved);
    onReorderLayers(newLayers);
  };

  const handleResetWidget = () => {
    if (!activeLayer) return;
    onUpdateLayer(activeLayer.id, {
      pos_x: 50,
      pos_y: 50,
      widget_width: 420,
      widget_height: 600,
      scale: 1.0,
      scale_x: 1.0,
      scale_y: 1.0,
      opacity: 1.0,
      widget_bg: "transparent",
      widget_blur: false,
      widget_radius: 12,
    });
  };

  const applyLayoutPreset = (preset: "game" | "chatting" | "banner") => {
    if (!activeLayer) return;
    if (preset === "game") {
      onUpdateLayer(activeLayer.id, {
        pos_x: 13,
        pos_y: 30,
        widget_width: 380,
        widget_height: 480,
        scale: 1.0,
        scale_x: 1.0,
        scale_y: 1.0,
      });
    } else if (preset === "chatting") {
      onUpdateLayer(activeLayer.id, {
        pos_x: 82,
        pos_y: 50,
        widget_width: 520,
        widget_height: 840,
        scale: 1.1,
        scale_x: 1.0,
        scale_y: 1.0,
      });
    } else if (preset === "banner") {
      onUpdateLayer(activeLayer.id, {
        pos_x: 50,
        pos_y: 88,
        widget_width: 960,
        widget_height: 160,
        scale: 1.0,
        scale_x: 1.0,
        scale_y: 1.0,
      });
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-cyan-500/10 rounded-xl text-cyan-400 border border-cyan-500/20">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Chat BotRix &amp; Widgets
            </h3>
          </div>
        </div>

        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono">
          {widgetLayers.length}/{MAX_WIDGET_LAYERS}
        </span>
      </div>

      {errorMsg && (
        <div className="flex items-center space-x-1.5 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/25 p-2.5 rounded-xl">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Add Widget Form */}
      <form
        onSubmit={handleAddSubmit}
        className="space-y-2.5 p-3 bg-slate-950/70 rounded-xl border border-slate-800"
      >
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
            <LinkIcon className="w-3.5 h-3.5 text-cyan-400" />
            <span>URL del Widget (BotRix, StreamElements, etc.)</span>
          </label>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://botrix.live/widgets/chat/..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono"
          />
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Nombre opcional (ej. Chat BotRix)"
            maxLength={40}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={!urlInput.trim() || widgetLayers.length >= MAX_WIDGET_LAYERS}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md shadow-cyan-600/20 transition-all active:scale-95 flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar</span>
          </button>
        </div>
      </form>

      {/* Active Widgets List */}
      {widgetLayers.length > 0 && (
        <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>Widgets en Lienzo ({widgetLayers.length})</span>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {widgetLayers.map((layer, idx) => {
              const isSelected = activeLayer?.id === layer.id;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-all border ${
                    isSelected
                      ? "bg-cyan-600/20 border-cyan-500 text-white font-semibold"
                      : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    <Globe className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                    <span className="truncate">{layer.name || `Widget ${idx + 1}`}</span>
                  </div>

                  <div className="flex items-center space-x-0.5 flex-shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => handleMoveLayer(idx, "up", e)}
                      className={`p-1 rounded transition-colors ${
                        idx === 0
                          ? "opacity-20 cursor-not-allowed text-slate-600"
                          : "text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                      }`}
                      title="Superponer al frente"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === widgetLayers.length - 1}
                      onClick={(e) => handleMoveLayer(idx, "down", e)}
                      className={`p-1 rounded transition-colors ${
                        idx === widgetLayers.length - 1
                          ? "opacity-20 cursor-not-allowed text-slate-600"
                          : "text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                      }`}
                      title="Enviar atrás"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_visible: !layer.is_visible });
                      }}
                      className={`p-1 rounded transition-colors ${
                        layer.is_visible
                          ? "text-emerald-400 hover:bg-emerald-500/20"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                      title={layer.is_visible ? "Ocultar en OBS" : "Mostrar en OBS"}
                    >
                      {layer.is_visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveLayer(layer.id);
                      }}
                      className="p-1 text-slate-500 hover:text-rose-400 rounded hover:bg-rose-500/10 transition-colors"
                      title="Eliminar widget"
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

      {/* Selected Widget Editor */}
      {activeLayer ? (
        <div className="space-y-3.5 p-3.5 bg-slate-950/80 rounded-xl border border-cyan-500/30">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-white truncate">
              <Sliders className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
              <span className="truncate max-w-[140px]">{activeLayer.name}</span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer(
                    activeLayer.id,
                    { widget_reload_id: (activeLayer.widget_reload_id || 1) + 1 },
                    true
                  )
                }
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
                title="Recargar widget"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Recargar</span>
              </button>

              <button
                type="button"
                onClick={handleResetWidget}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center space-x-1"
                title="Restablecer tamaño y posición"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Quick Scene Presets */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Posición Rápida</span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => applyLayoutPreset("game")}
                className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-cyan-600/20 text-slate-300 hover:text-cyan-200 border border-slate-800 hover:border-cyan-500/40 transition-colors"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Juego</span>
              </button>
              <button
                type="button"
                onClick={() => applyLayoutPreset("chatting")}
                className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-cyan-600/20 text-slate-300 hover:text-cyan-200 border border-slate-800 hover:border-cyan-500/40 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                <span>Charla</span>
              </button>
              <button
                type="button"
                onClick={() => applyLayoutPreset("banner")}
                className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-cyan-600/20 text-slate-300 hover:text-cyan-200 border border-slate-800 hover:border-cyan-500/40 transition-colors"
              >
                <PanelBottom className="w-3.5 h-3.5 text-cyan-400" />
                <span>Barra</span>
              </button>
            </div>
          </div>

          {/* Dimensions: Width & Height (px on 1920x1080) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-300">Ancho</span>
                <span className="font-mono text-cyan-400">
                  {Math.round(activeLayer.widget_width ?? 420)}px
                </span>
              </div>
              <input
                type="range"
                min="160"
                max="1920"
                step="10"
                value={activeLayer.widget_width ?? 420}
                onChange={(e) =>
                  onUpdateLayer(activeLayer.id, {
                    widget_width: parseInt(e.target.value, 10),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-300">Alto</span>
                <span className="font-mono text-cyan-400">
                  {Math.round(activeLayer.widget_height ?? 600)}px
                </span>
              </div>
              <input
                type="range"
                min="120"
                max="1080"
                step="10"
                value={activeLayer.widget_height ?? 600}
                onChange={(e) =>
                  onUpdateLayer(activeLayer.id, {
                    widget_height: parseInt(e.target.value, 10),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </div>
          </div>

          {/* Scale (Zoom) & Opacity */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-300 flex items-center space-x-1">
                  <Maximize2 className="w-3 h-3 text-cyan-400" />
                  <span>Zoom</span>
                </span>
                <span className="font-mono text-cyan-400">
                  {(activeLayer.scale ?? 1.0).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min="0.4"
                max="2.5"
                step="0.05"
                value={activeLayer.scale ?? 1.0}
                onChange={(e) =>
                  onUpdateLayer(activeLayer.id, {
                    scale: parseFloat(e.target.value),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-300">Opacidad</span>
                <span className="font-mono text-cyan-400">
                  {Math.round((activeLayer.opacity ?? 1.0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={activeLayer.opacity ?? 1.0}
                onChange={(e) =>
                  onUpdateLayer(activeLayer.id, {
                    opacity: parseFloat(e.target.value),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </div>
          </div>

          {/* Optional Container Background */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-semibold text-slate-300">
              <span>Fondo de Caja</span>
              <span className="font-mono text-[11px] text-slate-400">
                Borde: {activeLayer.widget_radius ?? 12}px
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {WIDGET_BG_OPTIONS.map((opt) => {
                const isActive =
                  (activeLayer.widget_bg || "transparent") === opt.bg &&
                  Boolean(activeLayer.widget_blur) === opt.blur;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(activeLayer.id, {
                        widget_bg: opt.bg,
                        widget_blur: opt.blur,
                      })
                    }
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      isActive
                        ? "bg-cyan-600 text-white border-cyan-500"
                        : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {(activeLayer.widget_bg || "transparent") !== "transparent" && (
              <input
                type="range"
                min="0"
                max="32"
                step="2"
                value={activeLayer.widget_radius ?? 12}
                onChange={(e) =>
                  onUpdateLayer(activeLayer.id, {
                    widget_radius: parseInt(e.target.value, 10),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 mt-1"
              />
            )}
          </div>

          {/* Edit URL & Name */}
          <form onSubmit={handleApplyEdit} className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Editar URL y Nombre</span>
              {activeLayer.widget_url && (
                <a
                  href={activeLayer.widget_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
                >
                  <span>Abrir enlace</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Nombre del widget"
              maxLength={40}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                placeholder="https://botrix.live/widgets/chat/..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                Aplicar
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="p-3 bg-slate-950/40 rounded-xl border border-dashed border-slate-800 text-center space-y-1">
          <p className="text-xs text-slate-400">
            Pega la URL de tu chat de BotRix u otro widget para agregarlo al lienzo y moverlo libremente.
          </p>
        </div>
      )}

      {/* Compatibility Info */}
      <div className="p-2.5 rounded-xl bg-cyan-950/20 border border-cyan-500/20 text-[11px] text-slate-400 leading-relaxed">
        <span className="text-cyan-300 font-semibold">Nota:</span> Los widgets nuevos se agregan como{" "}
        <span className="text-amber-300 font-semibold">Oculto en OBS</span> para que puedas ubicarlos y ajustar su tamaño antes de mostrarlos en vivo. Si un enlace aparece en blanco, el proveedor puede restringir la inserción en <code className="text-cyan-300">iframe</code>.
      </div>
    </div>
  );
}
