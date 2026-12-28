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
  Lock,
  Unlock,
} from "lucide-react";
import { OverlayLayer } from "@/types";
import { sanitizeWidgetUrl, detectWidgetName } from "@/lib/utils";
import { useI18n } from "@/components/AppProviders";

interface WidgetControlsProps {
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onAddWidgetLayer: (widget: { name: string; url: string }) => void;
  onUpdateLayer: (layerId: string, partial: Partial<OverlayLayer>, immediate?: boolean) => void;
  onRemoveLayer: (layerId: string) => void;
  onReorderLayers?: (newLayers: OverlayLayer[]) => void;
}

const MAX_SOURCE_LAYERS = 5;

const SOURCE_BG_DEFS = [
  { key: "none" as const, bg: "transparent", blur: false },
  { key: "dark" as const, bg: "rgba(0, 0, 0, 0.55)", blur: false },
  { key: "glass" as const, bg: "rgba(16, 15, 13, 0.72)", blur: true },
  { key: "solid" as const, bg: "rgba(10, 9, 7, 0.94)", blur: false },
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
  const { t } = useI18n();
  const [urlInput, setUrlInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sourceLayers = layers.filter((l) => l.type === "widget");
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

    if (sourceLayers.length >= MAX_SOURCE_LAYERS) {
      setErrorMsg(t.widgets.limitReached(MAX_SOURCE_LAYERS));
      return;
    }

    const cleanUrl = sanitizeWidgetUrl(urlInput);
    if (!cleanUrl) {
      setErrorMsg(t.widgets.invalidUrl);
      return;
    }

    const finalName =
      nameInput.trim() || detectWidgetName(cleanUrl, sourceLayers.length + 1);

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
      setErrorMsg(t.widgets.invalidSourceUrl);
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
    const neighborIdx = direction === "up" ? idx - 1 : idx + 1;
    if (neighborIdx < 0 || neighborIdx >= sourceLayers.length) return;

    const currentLayer = sourceLayers[idx];
    const neighborLayer = sourceLayers[neighborIdx];
    const allCurrentIdx = layers.findIndex((l) => l.id === currentLayer.id);
    const allNeighborIdx = layers.findIndex((l) => l.id === neighborLayer.id);
    if (allCurrentIdx < 0 || allNeighborIdx < 0) return;

    const newLayers = [...layers];
    [newLayers[allCurrentIdx], newLayers[allNeighborIdx]] = [
      newLayers[allNeighborIdx],
      newLayers[allCurrentIdx],
    ];
    onReorderLayers(newLayers);
  };

  const handleResetSource = () => {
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
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide" style={{ color: "var(--text-primary)" }}>
              {t.widgets.title}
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
          {sourceLayers.length}/{MAX_SOURCE_LAYERS}
        </span>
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
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Add Source Capture Form */}
      <form onSubmit={handleAddSubmit} className="lux-subcard p-3 space-y-2.5">
        <div className="space-y-1.5">
          <label
            className="text-xs font-semibold flex items-center space-x-1.5"
            style={{ color: "var(--text-primary)" }}
          >
            <LinkIcon className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
            <span>{t.widgets.urlLabel}</span>
          </label>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={t.widgets.urlPlaceholder}
            className="w-full rounded-[10px] px-3 py-2 text-xs focus:outline-none"
            style={{
              fontFamily: "var(--font-mono)",
              backgroundColor: "var(--bg-base)",
              border: "1px solid var(--border-medium)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t.widgets.nameOptionalPlaceholder}
            maxLength={40}
            className="flex-1 rounded-[10px] px-3 py-2 text-xs focus:outline-none"
            style={{
              backgroundColor: "var(--bg-base)",
              border: "1px solid var(--border-medium)",
              color: "var(--text-primary)",
            }}
          />
          <button
            type="submit"
            disabled={!urlInput.trim() || sourceLayers.length >= MAX_SOURCE_LAYERS}
            className="btn btn-primary btn-sm flex-shrink-0"
          >
            <Plus className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
            <span>{t.widgets.addBtn}</span>
          </button>
        </div>
      </form>

      {/* Active Source Layers List */}
      {sourceLayers.length > 0 && (
        <div className="lux-subcard p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span style={{ color: "var(--text-primary)" }}>
              {t.widgets.sourcesOnCanvas(sourceLayers.length)}
            </span>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {sourceLayers.map((layer, idx) => {
              const isSelected = activeLayer?.id === layer.id;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-all"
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
                    <Globe
                      className="w-3.5 h-3.5 flex-shrink-0"
                      style={{ color: isSelected ? "var(--accent-bright)" : "var(--text-muted)" }}
                    />
                    <span className="truncate">{layer.name || `${t.common.sourceFallback} ${idx + 1}`}</span>
                  </div>

                  <div className="flex items-center space-x-0.5 flex-shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => handleMoveLayer(idx, "up", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title={t.widgets.moveUpTooltip}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === sourceLayers.length - 1}
                      onClick={(e) => handleMoveLayer(idx, "down", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title={t.widgets.moveDownTooltip}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_locked: !layer.is_locked });
                      }}
                      className="p-1 rounded transition-colors"
                      style={{ color: layer.is_locked ? "var(--accent-bright)" : "var(--text-muted)" }}
                      title={
                        layer.is_locked
                          ? t.common.unlockLayerTooltip
                          : t.common.lockLayerTooltip
                      }
                    >
                      {layer.is_locked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_visible: !layer.is_visible });
                      }}
                      className="p-1 rounded transition-colors"
                      style={{ color: layer.is_visible ? "var(--success)" : "var(--text-muted)" }}
                      title={layer.is_visible ? t.common.hideInObs : t.common.showInObs}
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
                      className="p-1 rounded transition-colors hover:opacity-80"
                      style={{ color: "var(--danger)" }}
                      title={t.widgets.deleteTooltip}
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

      {/* Selected Source Editor */}
      {activeLayer ? (
        <div
          className="lux-subcard p-3.5 space-y-3.5"
          style={{ borderColor: "var(--border-accent)" }}
        >
          <div
            className="flex items-center justify-between pb-2"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div className="flex items-center space-x-1.5 text-xs font-bold truncate">
              <Sliders className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "var(--accent)" }} />
              <span className="truncate max-w-[140px]" style={{ color: "var(--text-primary)" }}>
                {activeLayer.name}
              </span>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer(
                    activeLayer.id,
                    { widget_reload_id: (activeLayer.widget_reload_id || 1) + 1 },
                    true
                  )
                }
                className="text-xs flex items-center space-x-1 transition-opacity hover:opacity-80"
                style={{ color: "var(--accent-bright)" }}
                title={t.widgets.reloadTooltip}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.widgets.reload}</span>
              </button>

              <button
                type="button"
                onClick={handleResetSource}
                className="text-xs flex items-center space-x-1 transition-opacity hover:opacity-80"
                style={{ color: "var(--text-body)" }}
                title={t.widgets.resetTooltip}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.common.reset}</span>
              </button>
            </div>
          </div>

          {/* Quick Scene Presets */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
              {t.widgets.quickPosition}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => applyLayoutPreset("game")}
                className="btn btn-secondary btn-sm px-2 py-1.5 text-xs justify-center"
              >
                <Gamepad2 className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>{t.widgets.presetGame}</span>
              </button>
              <button
                type="button"
                onClick={() => applyLayoutPreset("chatting")}
                className="btn btn-secondary btn-sm px-2 py-1.5 text-xs justify-center"
              >
                <MessageSquare className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>{t.widgets.presetChatting}</span>
              </button>
              <button
                type="button"
                onClick={() => applyLayoutPreset("banner")}
                className="btn btn-secondary btn-sm px-2 py-1.5 text-xs justify-center"
              >
                <PanelBottom className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>{t.widgets.presetBanner}</span>
              </button>
            </div>
          </div>

          {/* Dimensions: Width & Height */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span style={{ color: "var(--text-body)" }}>{t.widgets.width}</span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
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
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
                style={{ backgroundColor: "var(--slider-track)" }}
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span style={{ color: "var(--text-body)" }}>{t.widgets.height}</span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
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
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
                style={{ backgroundColor: "var(--slider-track)" }}
              />
            </div>
          </div>

          {/* Zoom & Opacity */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="flex items-center space-x-1" style={{ color: "var(--text-body)" }}>
                  <Maximize2 className="w-3 h-3" style={{ color: "var(--accent)" }} />
                  <span>{t.widgets.zoom}</span>
                </span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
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
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
                style={{ backgroundColor: "var(--slider-track)" }}
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span style={{ color: "var(--text-body)" }}>{t.widgets.opacity}</span>
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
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
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
                style={{ backgroundColor: "var(--slider-track)" }}
              />
            </div>
          </div>

          {/* Container Background */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>{t.widgets.boxBackground}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                {t.widgets.borderLabel}: {activeLayer.widget_radius ?? 12}px
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {SOURCE_BG_DEFS.map((opt) => {
                const isActive =
                  (activeLayer.widget_bg || "transparent") === opt.bg &&
                  Boolean(activeLayer.widget_blur) === opt.blur;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(activeLayer.id, {
                        widget_bg: opt.bg,
                        widget_blur: opt.blur,
                      })
                    }
                    className="py-1.5 text-xs font-semibold rounded-lg transition-colors"
                    style={
                      isActive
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
                    {t.widgets.bgOptions[opt.key]}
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
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer mt-1"
                style={{ backgroundColor: "var(--slider-track)" }}
              />
            )}
          </div>

          {/* Edit URL & Name */}
          <form
            onSubmit={handleApplyEdit}
            className="space-y-2 pt-2"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                {t.widgets.editUrlAndName}
              </span>
              {activeLayer.widget_url && (
                <a
                  href={activeLayer.widget_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] flex items-center space-x-1 hover:underline"
                  style={{ color: "var(--accent-bright)" }}
                >
                  <span>{t.widgets.openLink}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t.widgets.sourceNamePlaceholder}
              maxLength={40}
              className="w-full rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
              style={{
                backgroundColor: "var(--bg-base)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                placeholder={t.widgets.urlPlaceholder}
                className="flex-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
                style={{
                  fontFamily: "var(--font-mono)",
                  backgroundColor: "var(--bg-base)",
                  border: "1px solid var(--border-medium)",
                  color: "var(--text-primary)",
                }}
              />
              <button type="submit" className="btn btn-primary btn-sm px-3 py-1.5">
                {t.common.apply}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div
          className="p-3.5 rounded-xl text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px dashed var(--border-medium)",
          }}
        >
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-body)" }}>
            {t.widgets.emptyHint}
          </p>
        </div>
      )}

      {/* Compatibility Info */}
      <div
        className="p-2.5 rounded-xl text-[11px] leading-relaxed"
        style={{
          backgroundColor: "var(--accent-subtle)",
          border: "1px solid rgba(212, 160, 60, 0.20)",
          color: "var(--text-body)",
        }}
      >
        <span className="font-semibold" style={{ color: "var(--accent-bright)" }}>
          {t.widgets.noteLabel}
        </span>{" "}
        {t.widgets.noteBefore}
        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
          {t.widgets.noteHighlight}
        </span>
        {t.widgets.noteAfter}
      </div>
    </div>
  );
}
