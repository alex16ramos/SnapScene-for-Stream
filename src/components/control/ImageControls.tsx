"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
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
  Trash2,
  FolderOpen,
  AlertCircle,
  Plus,
  Layers,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Pencil,
  X,
  Lock,
  Unlock,
} from "lucide-react";
import { OverlayState, OverlayLayer, MediaItem } from "@/types";
import { parseGiphyUrl, extractMediaName } from "@/lib/utils";
import { useI18n } from "@/components/AppProviders";

interface ImageControlsProps {
  room: string;
  state: OverlayState;
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  token?: string;
  mediaVersion?: number;
  onMediaChanged?: () => void;
  onSelectLayer: (layerId: string | null) => void;
  onAddLayer: (media: { name: string; url: string }) => void;
  onUpdateLayer: (layerId: string, partial: Partial<OverlayLayer>) => void;
  onRemoveLayer: (layerId: string) => void;
  onReorderLayers?: (newLayers: OverlayLayer[]) => void;
  onBroadcastChange: (partial: Partial<OverlayState>) => void;
}

const MAX_IMAGE_LIMIT = 10;
const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

const TIMER_OPTIONS = [
  { label: "Fijo", value: 0 },
  { label: "5s", value: 5 },
  { label: "10s", value: 10 },
  { label: "15s", value: 15 },
  { label: "30s", value: 30 },
  { label: "60s", value: 60 },
];

export function ImageControls({
  room,
  state,
  layers,
  selectedLayerId,
  token,
  mediaVersion,
  onMediaChanged,
  onSelectLayer,
  onAddLayer,
  onUpdateLayer,
  onRemoveLayer,
  onReorderLayers,
  onBroadcastChange,
}: ImageControlsProps) {
  const { t } = useI18n();
  const [savedImages, setSavedImages] = useState<MediaItem[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline rename state
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [editingImageName, setEditingImageName] = useState<string>("");

  // Filter only image layers
  const imageLayers = layers.filter((l) => l.type !== "text" && l.type !== "widget");

  // Selected layer
  const activeLayer = imageLayers.find((l) => l.id === selectedLayerId) || null;

  // Reorder layers up or down (within full layers stack to preserve text layers)
  const handleMoveLayer = (idx: number, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onReorderLayers) return;
    const targetLayer = imageLayers[idx];
    if (!targetLayer) return;

    const allIdx = layers.findIndex((l) => l.id === targetLayer.id);
    const targetIdx = direction === "up" ? allIdx - 1 : allIdx + 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;

    const newLayers = [...layers];
    const [moved] = newLayers.splice(allIdx, 1);
    newLayers.splice(targetIdx, 0, moved);
    onReorderLayers(newLayers);
  };

  // Load saved images from API
  const loadSavedImages = useCallback(async () => {
    try {
      const res = await fetch(`/api/media?room=${room}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.images)) {
          setSavedImages(data.images);
        }
      }
    } catch {
      // Fallback
    }
  }, [room]);

  useEffect(() => {
    loadSavedImages();
  }, [loadSavedImages, mediaVersion]);

  // Upload local file
  const handleFileUpload = async (file: File) => {
    setErrorMsg(null);

    if (savedImages.length >= MAX_IMAGE_LIMIT) {
      setErrorMsg(t.images.limitReached(MAX_IMAGE_LIMIT));
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      setErrorMsg(t.images.fileTooLarge(sizeMB));
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("room", room);
      formData.append("mediaType", "image");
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
        throw new Error(data.message || t.images.uploadError);
      }

      if (data.item) {
        setSavedImages((prev) => [data.item, ...prev].slice(0, MAX_IMAGE_LIMIT));
      } else {
        loadSavedImages();
      }

      onMediaChanged?.();

      // Add to active overlay layers
      onAddLayer({ name: file.name.replace(/\.[^/.]+$/, ""), url: data.url });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.images.uploadError;
      setErrorMsg(msg);
    } finally {
      setIsUploading(false);
    }
  };

  // Add external URL (with automatic GIPHY & image normalization)
  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setErrorMsg(null);

    const rawUrl = urlInput.trim();
    const targetUrl = parseGiphyUrl(rawUrl);
    const targetName =
      nameInput.trim() || `${t.common.imagePrefix} ${savedImages.length + 1}`;

    onAddLayer({ name: targetName, url: targetUrl });

    if (savedImages.length < MAX_IMAGE_LIMIT) {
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
            mediaType: "image",
          }),
        });

        const data = await res.json();
        if (data.success && data.item) {
          setSavedImages((prev) => [data.item, ...prev].slice(0, MAX_IMAGE_LIMIT));
          onMediaChanged?.();
        }
      } catch {
        // Safe catch
      }
    }

    setUrlInput("");
    setNameInput("");
  };

  // Rename saved image
  const handleSaveRename = async (id: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = editingImageName.trim();
    if (!cleanName) {
      setEditingImageId(null);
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
        setSavedImages((prev) =>
          prev.map((item) => (item.id === id ? { ...item, name: cleanName } : item))
        );
        onMediaChanged?.();
      }
    } catch {
      // Safe catch
    } finally {
      setEditingImageId(null);
    }
  };

  // Delete saved image (with cascade delete from overlay stage)
  const handleDeleteSavedImage = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg(null);

    const targetItem = savedImages.find((img) => img.id === id);
    if (targetItem) {
      // Cascade delete: remove any active layer currently displaying this image
      const activeUsingThis = layers.filter((l) => l.image_url === targetItem.url);
      activeUsingThis.forEach((l) => onRemoveLayer(l.id));
    }

    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/media?id=${id}&room=${room}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        setSavedImages((prev) => prev.filter((img) => img.id !== id));
        onMediaChanged?.();
      }
    } catch {
      // Safe catch
    }
  };

  // Reset selected layer transforms
  const resetLayerTransforms = () => {
    if (!activeLayer) return;
    onUpdateLayer(activeLayer.id, {
      opacity: 1.0,
      scale: 1.0,
      scale_x: 1.0,
      scale_y: 1.0,
      pos_x: 50.0,
      pos_y: 50.0,
    });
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
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide" style={{ color: "var(--text-primary)" }}>
              {t.images.title}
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
          {savedImages.length}/{MAX_IMAGE_LIMIT}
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
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Active Layers List on Overlay */}
      {imageLayers.length > 0 && (
        <div className="lux-subcard p-2.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center space-x-1.5" style={{ color: "var(--accent-bright)" }}>
              <Layers className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
              <span>{t.images.layersOnScreen(imageLayers.length)}</span>
            </span>
          </div>

          <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {imageLayers.map((layer, idx) => {
              const isSelected = activeLayer?.id === layer.id;
              const cleanName = `${t.common.imagePrefix} ${idx + 1}`;

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-all"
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
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={layer.image_url}
                      alt={cleanName}
                      className="w-5 h-5 object-contain rounded flex-shrink-0"
                      style={{ backgroundColor: "var(--bg-base)" }}
                    />
                    <span className="truncate text-xs font-medium">{cleanName}</span>
                  </div>

                  <div className="flex items-center space-x-0.5 flex-shrink-0">
                    {/* Move Up in Stack (bring to front) */}
                    <button
                      disabled={idx === 0}
                      onClick={(e) => handleMoveLayer(idx, "up", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title={t.images.moveUpTooltip}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    {/* Move Down in Stack (send to back) */}
                    <button
                      disabled={idx === imageLayers.length - 1}
                      onClick={(e) => handleMoveLayer(idx, "down", e)}
                      className="p-1 rounded transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                      style={{ color: "var(--text-body)" }}
                      title={t.images.moveDownTooltip}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_visible: !layer.is_visible });
                      }}
                      className="p-1 rounded transition-colors"
                      style={{ color: layer.is_visible ? "var(--success)" : "var(--text-muted)" }}
                      title={layer.is_visible ? t.common.hide : t.common.show}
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
                      title={t.images.removeFromScreenTooltip}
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

      {/* Selected Layer Opacity & Scale Sliders */}
      {activeLayer ? (
        <div
          className="lux-subcard p-3 space-y-3"
          style={{ borderColor: "var(--border-accent)" }}
        >
          <div
            className="flex items-center justify-between pb-1.5 text-xs"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div className="flex items-center space-x-1.5 font-bold" style={{ color: "var(--text-primary)" }}>
              <Sliders className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
              <span className="truncate max-w-[140px]">
                {activeLayer.name?.toLowerCase().includes("capa principal")
                  ? extractMediaName(activeLayer.image_url, t.common.imagePrefix)
                  : activeLayer.name}
              </span>
            </div>
            <button
              onClick={resetLayerTransforms}
              className="text-xs flex items-center space-x-1 transition-opacity hover:opacity-80"
              style={{ color: "var(--text-body)" }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.common.reset}</span>
            </button>
          </div>

          {/* Opacity Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>{t.images.opacity}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {Math.round((activeLayer.opacity ?? 1.0) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={activeLayer.opacity ?? 1.0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateLayer(activeLayer.id, { opacity: isNaN(val) ? 1.0 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "var(--slider-track)" }}
            />
          </div>

          {/* Width / Ancho Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>{t.images.widthHorizontal}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {((activeLayer.scale_x ?? 1.0) * (activeLayer.scale ?? 1.0)).toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="4"
              step="0.05"
              value={activeLayer.scale_x ?? 1.0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateLayer(activeLayer.id, { scale_x: isNaN(val) ? 1.0 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "var(--slider-track)" }}
            />
          </div>

          {/* Height / Alto Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>{t.images.heightVertical}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {((activeLayer.scale_y ?? 1.0) * (activeLayer.scale ?? 1.0)).toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="4"
              step="0.05"
              value={activeLayer.scale_y ?? 1.0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateLayer(activeLayer.id, { scale_y: isNaN(val) ? 1.0 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "var(--slider-track)" }}
            />
          </div>

          {/* Proportional Scale Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: "var(--text-body)" }}>{t.images.generalScale}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {(activeLayer.scale ?? 1.0).toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="4"
              step="0.05"
              value={activeLayer.scale ?? 1.0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateLayer(activeLayer.id, { scale: isNaN(val) ? 1.0 : val });
              }}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
              style={{ backgroundColor: "var(--slider-track)" }}
            />
          </div>

          {/* Auto-Hide Duration Buttons */}
          <div className="pt-1.5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <div className="flex items-center justify-between mb-1.5 text-xs">
              <span className="flex items-center space-x-1 font-semibold" style={{ color: "var(--text-body)" }}>
                <Clock className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>{t.images.autoHide}</span>
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
                {activeLayer.auto_hide_seconds ? `${activeLayer.auto_hide_seconds}s` : t.common.fixed}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {TIMER_OPTIONS.map((opt) => {
                const active = (activeLayer.auto_hide_seconds || 0) === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => onUpdateLayer(activeLayer.id, { auto_hide_seconds: opt.value })}
                    className="py-1 text-xs font-medium rounded transition-colors"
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
                    {opt.value === 0 ? t.common.fixed : opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="p-3 rounded-xl text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px dashed var(--border-medium)",
          }}
        >
          <p className="text-xs" style={{ color: "var(--text-body)" }}>
            {t.images.noLayerSelected}
          </p>
        </div>
      )}

      {/* Saved Gallery (10 items max) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold">
          <div className="flex items-center space-x-1.5" style={{ color: "var(--text-primary)" }}>
            <FolderOpen className="w-4 h-4" style={{ color: "var(--accent)" }} />
            <span>{t.images.savedGallery(savedImages.length, MAX_IMAGE_LIMIT)}</span>
          </div>
        </div>

        {savedImages.length > 0 ? (
          <div className="grid grid-cols-5 gap-2">
            {savedImages.map((img) => {
              const isAlreadyActive = layers.some(
                (l) => l.type === "image" && l.image_url === img.url && l.is_visible
              );
              const isEditing = editingImageId === img.id;

              return (
                <div
                  key={img.id}
                  onClick={() => {
                    if (!isEditing) onAddLayer({ name: img.name, url: img.url });
                  }}
                  className="group relative rounded-xl p-1.5 cursor-pointer transition-all flex flex-col items-center"
                  style={
                    isAlreadyActive
                      ? {
                          backgroundColor: "var(--bg-surface)",
                          border: "1px solid rgba(61, 158, 92, 0.7)",
                        }
                      : {
                          backgroundColor: "var(--bg-surface)",
                          border: "1px solid var(--border-subtle)",
                        }
                  }
                  title={`${img.name} (${t.images.clickToAddTooltip})`}
                >
                  <div
                    className="w-full h-14 rounded-lg overflow-hidden flex items-center justify-center relative"
                    style={{ backgroundColor: "var(--bg-base)" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name}
                      className="w-full h-full object-contain"
                    />
                    {isAlreadyActive ? (
                      <div
                        className="absolute top-1 left-1 rounded-full p-0.5 shadow"
                        style={{ backgroundColor: "var(--success)", color: "#fff" }}
                      >
                        <Check className="w-3 h-3" />
                      </div>
                    ) : (
                      <div
                        className="absolute inset-0 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                        style={{ backgroundColor: "rgba(212, 160, 60, 0.25)" }}
                      >
                        <Plus className="w-4 h-4" style={{ color: "var(--text-primary)" }} />
                      </div>
                    )}

                    {/* Action buttons (Rename & Delete) */}
                    <div className="absolute top-1 right-1 flex items-center space-x-0.5 opacity-0 group-hover:opacity-100 transition-all z-20">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingImageId(img.id);
                          setEditingImageName(img.name);
                        }}
                        className="p-1 rounded shadow"
                        style={{
                          backgroundColor: "var(--badge-dark-bg)",
                          color: "var(--accent-bright)",
                        }}
                        title={t.images.renameImageTooltip}
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteSavedImage(img.id, e)}
                        className="p-1 rounded shadow"
                        style={{
                          backgroundColor: "var(--badge-dark-bg)",
                          color: "var(--danger)",
                        }}
                        title={t.images.deleteFromGalleryTooltip}
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>

                  {/* Name or inline rename input */}
                  {isEditing ? (
                    <div
                      className="w-full mt-1.5 flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={editingImageName}
                        onChange={(e) => setEditingImageName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveRename(img.id);
                          if (e.key === "Escape") setEditingImageId(null);
                        }}
                        autoFocus
                        className="w-full rounded px-1 py-0.5 text-xs focus:outline-none"
                        style={{
                          backgroundColor: "var(--bg-base)",
                          border: "1px solid var(--border-accent)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <button
                        onClick={() => handleSaveRename(img.id)}
                        className="p-1 rounded"
                        style={{ color: "var(--success)", backgroundColor: "var(--bg-base)" }}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setEditingImageId(null)}
                        className="p-1 rounded"
                        style={{ color: "var(--text-body)", backgroundColor: "var(--bg-base)" }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span
                      className="text-xs font-semibold truncate w-full text-center mt-1.5 px-0.5"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {img.name}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-center py-3" style={{ color: "var(--text-muted)" }}>
            {t.images.noSavedImages}
          </p>
        )}
      </div>

      {/* Upload Zone & Link Input */}
      <div className="space-y-2 pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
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
          onClick={() => {
            if (savedImages.length >= MAX_IMAGE_LIMIT) {
              setErrorMsg(t.images.limitReached(MAX_IMAGE_LIMIT));
              return;
            }
            fileInputRef.current?.click();
          }}
          className={`rounded-xl py-3 px-2 text-center cursor-pointer transition-all ${
            savedImages.length >= MAX_IMAGE_LIMIT ? "opacity-40 cursor-not-allowed" : ""
          }`}
          style={
            isDraggingFile
              ? {
                  backgroundColor: "var(--accent-subtle)",
                  border: "1px dashed var(--accent-bright)",
                }
              : {
                  backgroundColor: "var(--bg-surface)",
                  border: "1px dashed var(--border-medium)",
                }
          }
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            disabled={savedImages.length >= MAX_IMAGE_LIMIT}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />

          <div className="flex items-center justify-center space-x-2">
            <Upload className="w-4 h-4" style={{ color: "var(--accent)" }} />
            <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
              {isUploading ? t.images.uploading : t.images.uploadPrompt}
            </span>
          </div>
        </div>

        {/* GIPHY Recommendation Banner */}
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
              GIPHY
            </span>
            <span className="text-xs truncate" style={{ color: "var(--text-body)" }}>
              {t.images.giphyDesc}
            </span>
          </div>
          <a
            href="https://giphy.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm px-2.5 py-1 text-xs flex-shrink-0"
          >
            <span>{t.images.searchGifs}</span>
            <ExternalLink className="w-2.5 h-2.5" style={{ color: "var(--accent)" }} />
          </a>
        </div>

        {/* External URL Input */}
        <form onSubmit={handleUrlSubmit} className="flex gap-1.5">
          <div className="relative flex-1">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder={t.images.urlPlaceholder}
              className="w-full rounded-[10px] px-2.5 py-1.5 text-xs focus:outline-none pr-7"
              style={{
                backgroundColor: "var(--bg-base)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            />
            <LinkIcon
              className="absolute right-2 top-2 w-3.5 h-3.5"
              style={{ color: "var(--text-muted)" }}
            />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="btn btn-primary btn-sm px-3 py-1.5"
          >
            {t.common.add}
          </button>
        </form>
      </div>
    </div>
  );
}
