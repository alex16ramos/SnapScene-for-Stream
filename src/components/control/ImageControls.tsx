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
} from "lucide-react";
import { OverlayState, OverlayLayer, MediaItem } from "@/types";
import { parseGiphyUrl, extractMediaName } from "@/lib/utils";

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

  // Selected layer
  const activeLayer = layers.find((l) => l.id === selectedLayerId) || null;

  // Reorder layers up or down
  const handleMoveLayer = (idx: number, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onReorderLayers) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;
    const newLayers = [...layers];
    const [moved] = newLayers.splice(idx, 1);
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
      setErrorMsg(`Límite alcanzado: Máximo ${MAX_IMAGE_LIMIT} imágenes guardadas.`);
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      setErrorMsg(`El archivo pesa ${sizeMB} MB. El máximo es de 8 MB.`);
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
        throw new Error(data.message || "Error al subir imagen");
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
      const msg = err instanceof Error ? err.message : "Error al subir archivo";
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
      nameInput.trim() || `Imagen ${savedImages.length + 1}`;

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
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white tracking-wide">
              Imágenes & Capas Simultáneas
            </h3>
            <p className="text-[11px] text-slate-400">
              {layers.filter((l) => l.is_visible).length} activa(s) en OBS
            </p>
          </div>
        </div>

        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
          {savedImages.length}/{MAX_IMAGE_LIMIT}
        </span>
      </div>

      {errorMsg && (
        <div className="flex items-center space-x-1.5 text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/25 p-2 rounded-lg">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Active Layers List on Overlay */}
      {layers.length > 0 && (
        <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="flex items-center space-x-1 text-indigo-300">
              <Layers className="w-3 h-3" />
              <span>Capas en Pantalla ({layers.length})</span>
            </span>
            <span className="text-[10px] text-slate-500 font-mono">Arriba = Al frente</span>
          </div>

          <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {layers.map((layer, idx) => {
              const isSelected = activeLayer?.id === layer.id;
              const cleanName =
                !layer.name || layer.name.toLowerCase().includes("capa principal")
                  ? extractMediaName(layer.image_url, `Imagen ${idx + 1}`)
                  : layer.name;

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-all border ${
                    isSelected
                      ? "bg-indigo-600/20 border-indigo-500/50 text-white font-medium"
                      : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={layer.image_url}
                      alt={cleanName}
                      className="w-5 h-5 object-contain rounded bg-slate-950 flex-shrink-0"
                    />
                    <span className="truncate text-[11px]">{cleanName}</span>
                  </div>

                  <div className="flex items-center space-x-0.5 flex-shrink-0">
                    {/* Move Up in Stack (bring to front) */}
                    <button
                      disabled={idx === 0}
                      onClick={(e) => handleMoveLayer(idx, "up", e)}
                      className={`p-1 rounded transition-colors ${
                        idx === 0
                          ? "opacity-20 cursor-not-allowed text-slate-600"
                          : "text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                      }`}
                      title="Subir capa (superponer al frente)"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    {/* Move Down in Stack (send to back) */}
                    <button
                      disabled={idx === layers.length - 1}
                      onClick={(e) => handleMoveLayer(idx, "down", e)}
                      className={`p-1 rounded transition-colors ${
                        idx === layers.length - 1
                          ? "opacity-20 cursor-not-allowed text-slate-600"
                          : "text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                      }`}
                      title="Bajar capa (enviar al fondo)"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { is_visible: !layer.is_visible });
                      }}
                      className={`p-1 rounded transition-colors ${
                        layer.is_visible
                          ? "text-emerald-400 hover:bg-emerald-500/20"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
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
                      className="p-1 text-slate-500 hover:text-rose-400 rounded hover:bg-rose-500/10 transition-colors"
                      title="Quitar de pantalla"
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
        <div className="space-y-3 p-3 bg-slate-950/80 rounded-xl border border-indigo-500/30">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 text-xs">
            <div className="flex items-center space-x-1.5 font-bold text-white">
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              <span className="truncate max-w-[140px]">
                {activeLayer.name?.toLowerCase().includes("capa principal")
                  ? extractMediaName(activeLayer.image_url, "Imagen")
                  : activeLayer.name}
              </span>
            </div>
            <button
              onClick={resetLayerTransforms}
              className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center space-x-0.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* Opacity Slider (Requested by user) */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-slate-300">Opacidad</span>
              <span className="font-mono text-indigo-400 font-semibold">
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
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Width / Ancho Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-slate-300">Ancho (Horizontal)</span>
              <span className="font-mono text-indigo-400 font-semibold">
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
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Height / Alto Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-slate-300">Alto (Vertical)</span>
              <span className="font-mono text-indigo-400 font-semibold">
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
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Proportional Scale Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-slate-300">Escala General</span>
              <span className="font-mono text-indigo-400 font-semibold">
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
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Auto-Hide Duration Buttons */}
          <div className="pt-1.5 border-t border-slate-800/60">
            <div className="flex items-center justify-between mb-1.5 text-[11px] text-slate-400">
              <span className="flex items-center space-x-1">
                <Clock className="w-3 h-3 text-indigo-400" />
                <span>Auto-Ocultar:</span>
              </span>
              <span className="font-mono text-indigo-400">
                {activeLayer.auto_hide_seconds ? `${activeLayer.auto_hide_seconds}s` : "Fijo"}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onUpdateLayer(activeLayer.id, { auto_hide_seconds: opt.value })}
                  className={`py-1 text-[10px] font-medium rounded border transition-colors ${
                    (activeLayer.auto_hide_seconds || 0) === opt.value
                      ? "bg-indigo-600 text-white border-indigo-500"
                      : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-slate-950/40 rounded-xl border border-dashed border-slate-800 text-center">
          <p className="text-[11px] text-slate-500">
            Ninguna capa seleccionada. Haz clic en una imagen para activarla y editar su opacidad/tamaño.
          </p>
        </div>
      )}

      {/* Saved Gallery (10 items max) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold text-slate-300">
          <div className="flex items-center space-x-1.5">
            <FolderOpen className="w-4 h-4 text-indigo-400" />
            <span>Galería Guardada ({savedImages.length}/{MAX_IMAGE_LIMIT})</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">+ para activar</span>
        </div>

        {savedImages.length > 0 ? (
          <div className="grid grid-cols-5 gap-2">
            {savedImages.map((img) => {
              const isAlreadyActive = layers.some(
                (l) => l.image_url === img.url && l.is_visible
              );
              const isEditing = editingImageId === img.id;

              return (
                <div
                  key={img.id}
                  onClick={() => {
                    if (!isEditing) onAddLayer({ name: img.name, url: img.url });
                  }}
                  className={`group relative rounded-xl border p-1.5 cursor-pointer transition-all flex flex-col items-center bg-slate-950/80 hover:bg-slate-900 ${
                    isAlreadyActive
                      ? "border-emerald-500 ring-1 ring-emerald-500/40"
                      : "border-slate-800 hover:border-slate-700"
                  }`}
                  title={`${img.name} (Clic para proyectar en OBS)`}
                >
                  <div className="w-full h-14 bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name}
                      className="w-full h-full object-contain"
                    />
                    {isAlreadyActive ? (
                      <div className="absolute top-1 left-1 bg-emerald-500 text-white rounded-full p-0.5 shadow">
                        <Check className="w-3 h-3" />
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-indigo-600/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Plus className="w-4 h-4 text-white" />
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
                        className="p-1 bg-slate-950/90 hover:bg-indigo-600 text-slate-300 hover:text-white rounded shadow"
                        title="Renombrar imagen"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteSavedImage(img.id, e)}
                        className="p-1 bg-slate-950/90 hover:bg-rose-600 text-slate-300 hover:text-white rounded shadow"
                        title="Eliminar de la galería"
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
                        className="w-full bg-slate-900 border border-indigo-500 rounded px-1 py-0.5 text-xs text-white focus:outline-none"
                      />
                      <button
                        onClick={() => handleSaveRename(img.id)}
                        className="p-1 text-emerald-400 hover:text-white bg-slate-900 rounded"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setEditingImageId(null)}
                        className="p-1 text-slate-400 hover:text-white bg-slate-900 rounded"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-200 truncate w-full text-center mt-1.5 px-0.5">
                      {img.name}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-3">
            No tienes imágenes guardadas. Arrastra archivos abajo.
          </p>
        )}
      </div>

      {/* Upload Zone & Link Input */}
      <div className="space-y-2 pt-1 border-t border-slate-800">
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
              setErrorMsg(`Límite alcanzado: Máximo ${MAX_IMAGE_LIMIT} imágenes.`);
              return;
            }
            fileInputRef.current?.click();
          }}
          className={`border border-dashed rounded-xl py-3 px-2 text-center cursor-pointer transition-all ${
            isDraggingFile
              ? "border-indigo-500 bg-indigo-500/10"
              : "border-slate-800 hover:border-slate-700 bg-slate-950/40"
          } ${savedImages.length >= MAX_IMAGE_LIMIT ? "opacity-40 cursor-not-allowed" : ""}`}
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
            <Upload className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold text-slate-300">
              {isUploading ? "Subiendo..." : "Subir Imagen o GIF (máx. 8 MB)"}
            </span>
          </div>
        </div>

        {/* GIPHY Recommendation Banner */}
        <div className="flex items-center justify-between p-2 bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-slate-900 border border-purple-500/30 rounded-xl text-xs">
          <div className="flex items-center space-x-2 truncate">
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-purple-500 text-white shadow-sm tracking-wider">
              GIPHY
            </span>
            <span className="text-[11px] text-slate-300 truncate">
              Copia y pega cualquier GIF de GIPHY
            </span>
          </div>
          <a
            href="https://giphy.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-1 text-[10px] font-bold text-purple-300 hover:text-white px-2 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 transition-colors flex-shrink-0"
          >
            <span>Buscar GIFs</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>

        {/* External URL Input */}
        <form onSubmit={handleUrlSubmit} className="flex gap-1.5">
          <div className="relative flex-1">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="URL de imagen / GIF..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 pr-7"
            />
            <LinkIcon className="absolute right-2 top-2 w-3.5 h-3.5 text-slate-500" />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-lg text-xs font-semibold"
          >
            Añadir
          </button>
        </form>
      </div>
    </div>
  );
}
