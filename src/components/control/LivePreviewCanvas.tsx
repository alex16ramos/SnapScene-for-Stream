"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  Eye,
  EyeOff,
  Crosshair,
  Volume2,
  Layers,
  Trash2,
  PenTool,
  Type,
  Globe,
  Lock,
  Unlock,
} from "lucide-react";
import { OverlayState, OverlayLayer, DrawingLayer, DrawingStroke } from "@/types";
import { extractMediaName, getLayerZIndex } from "@/lib/utils";

interface LivePreviewCanvasProps {
  state: OverlayState;
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  drawing?: DrawingLayer;
  isDrawingModeActive?: boolean;
  activeDrawingTool?: "pencil" | "eraser";
  strokeColor?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayer: (layerId: string, partial: Partial<OverlayLayer>) => void;
  onQuickPosition: (posX: number, posY: number) => void;
  onVisibilityToggle: (layerId?: string) => void;
  onLockToggle?: (layerId?: string) => void;
  onDeleteLayer?: (layerId: string) => void;
  onAddDrawingStroke?: (stroke: DrawingStroke) => void;
  onEraseDrawingAt?: (x: number, y: number, radius: number) => void;
  onEraseStrokeId?: (strokeId: string) => void;
}

export function LivePreviewCanvas({
  state,
  layers,
  selectedLayerId,
  drawing,
  isDrawingModeActive = false,
  activeDrawingTool = "pencil",
  strokeColor = "#EF4444",
  strokeWidth = 8,
  strokeOpacity = 1.0,
  onSelectLayer,
  onUpdateLayer,
  onQuickPosition,
  onVisibilityToggle,
  onLockToggle,
  onDeleteLayer,
  onAddDrawingStroke,
  onEraseDrawingAt,
  onEraseStrokeId,
}: LivePreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageScale, setStageScale] = useState<number>(0.5);
  const [isInteracting, setIsInteracting] = useState(false);
  const [liveStroke, setLiveStroke] = useState<DrawingStroke | null>(null);
  const currentStrokeRef = useRef<DrawingStroke | null>(null);
  const [eraserPos, setEraserPos] = useState<{ x: number; y: number } | null>(null);

  // Clean up any in-progress stroke if drawing mode or active tool changes
  useEffect(() => {
    if (!isDrawingModeActive || activeDrawingTool === "eraser") {
      setLiveStroke(null);
      currentStrokeRef.current = null;
    }
  }, [isDrawingModeActive, activeDrawingTool]);

  // Dynamically calculate scale factor to fit 1920x1080 stage inside responsive container
  useEffect(() => {
    const updateScale = () => {
      if (containerRef.current) {
        const width = containerRef.current.clientWidth;
        setStageScale(width / 1920);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    window.addEventListener("resize", updateScale);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, []);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  // Window-level smooth delta dragging
  const handleLayerPointerDown = (e: React.PointerEvent, layer: OverlayLayer) => {
    if (isDrawingModeActive || layer.is_locked) return; // Prioritize drawing or pass through locked layers
    e.preventDefault();
    e.stopPropagation();
    onSelectLayer(layer.id);
    setIsInteracting(true);

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    const startX = e.clientX;
    const startY = e.clientY;
    const startPosX = layer.pos_x;
    const startPosY = layer.pos_y;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;

      // Convert delta pixels to percentage of container
      const deltaPercentX = (deltaX / rect.width) * 100;
      const deltaPercentY = (deltaY / rect.height) * 100;

      const newPosX = Math.max(-50, Math.min(150, Math.round((startPosX + deltaPercentX) * 10) / 10));
      const newPosY = Math.max(-50, Math.min(150, Math.round((startPosY + deltaPercentY) * 10) / 10));

      onUpdateLayer(layer.id, { pos_x: newPosX, pos_y: newPosY });
    };

    const onPointerUp = () => {
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // Window-level smooth corner resizing (locks opposite corner in place)
  const handleResizeCorner = (
    e: React.PointerEvent,
    layer: OverlayLayer,
    corner: "top-left" | "top-right" | "bottom-left" | "bottom-right"
  ) => {
    if (layer.is_locked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsInteracting(true);

    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();

    const layerEl = (e.currentTarget as HTMLElement).closest("[data-layer-id]") as HTMLElement;
    const contentEl = layerEl?.querySelector("img, div[data-text-content], div[data-widget-content]") || layerEl;
    const contentRect = contentEl ? contentEl.getBoundingClientRect() : containerRect;

    const startX = e.clientX;
    const startY = e.clientY;
    const startPosX = layer.pos_x;
    const startPosY = layer.pos_y;
    const startScale = Math.max(0.01, layer.scale || 1.0);
    const startWidthPercent = Math.max(1, (contentRect.width / containerRect.width) * 100);
    const startHeightPercent = Math.max(1, (contentRect.height / containerRect.height) * 100);
    const isTextLayer = layer.type === "text";
    const startFontSize = layer.font_size || 48;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaClientX = moveEvent.clientX - startX;
      const deltaClientY = moveEvent.clientY - startY;

      const deltaPercentX = (deltaClientX / containerRect.width) * 100;
      const deltaPercentY = (deltaClientY / containerRect.height) * 100;

      // Positive delta means expanding outward
      const factorX = corner.includes("right") ? deltaPercentX : -deltaPercentX;
      const factorY = corner.includes("bottom") ? deltaPercentY : -deltaPercentY;

      // Use average relative change for proportional scaling
      const ratioX = factorX / startWidthPercent;
      const ratioY = factorY / startHeightPercent;
      const avgRatio = (ratioX + ratioY) / 2;

      // For text layers: directly link box resize to font_size (scale remains 1.0)
      if (isTextLayer) {
        let newFontSize = Math.round(startFontSize * (1 + avgRatio));
        newFontSize = Math.max(16, Math.min(180, newFontSize));

        const actualMultiplier = newFontSize / startFontSize;
        const actualDeltaW = (actualMultiplier - 1) * startWidthPercent;
        const actualDeltaH = (actualMultiplier - 1) * startHeightPercent;

        const deltaXCenter = corner.includes("right") ? actualDeltaW / 2 : -actualDeltaW / 2;
        const deltaYCenter = corner.includes("bottom") ? actualDeltaH / 2 : -actualDeltaH / 2;

        const newPosX = Math.max(
          -50,
          Math.min(150, Math.round((startPosX + deltaXCenter) * 10) / 10)
        );
        const newPosY = Math.max(
          -50,
          Math.min(150, Math.round((startPosY + deltaYCenter) * 10) / 10)
        );

        onUpdateLayer(layer.id, {
          font_size: newFontSize,
          scale: 1.0,
          pos_x: newPosX,
          pos_y: newPosY,
        });
        return;
      }

      let newScale = startScale * (1 + avgRatio);
      newScale = Math.max(0.1, Math.min(4.0, Math.round(newScale * 20) / 20));

      // Calculate exact actual delta based on the clamped scale to keep opposite corner 100% stationary
      const actualMultiplier = newScale / startScale;
      const actualDeltaW = (actualMultiplier - 1) * startWidthPercent;
      const actualDeltaH = (actualMultiplier - 1) * startHeightPercent;

      const deltaXCenter = corner.includes("right") ? actualDeltaW / 2 : -actualDeltaW / 2;
      const deltaYCenter = corner.includes("bottom") ? actualDeltaH / 2 : -actualDeltaH / 2;

      const newPosX = Math.max(
        -50,
        Math.min(150, Math.round((startPosX + deltaXCenter) * 10) / 10)
      );
      const newPosY = Math.max(
        -50,
        Math.min(150, Math.round((startPosY + deltaYCenter) * 10) / 10)
      );

      onUpdateLayer(layer.id, {
        scale: newScale,
        pos_x: newPosX,
        pos_y: newPosY,
      });
    };

    const onPointerUp = () => {
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // Width resizing (locks opposite edge in place)
  const handleResizeWidth = (
    e: React.PointerEvent,
    layer: OverlayLayer,
    edge: "left" | "right"
  ) => {
    if (layer.is_locked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsInteracting(true);

    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();

    const layerEl = (e.currentTarget as HTMLElement).closest("[data-layer-id]") as HTMLElement;
    const contentEl = layerEl?.querySelector("img, div[data-text-content], div[data-widget-content]") || layerEl;
    const contentRect = contentEl ? contentEl.getBoundingClientRect() : containerRect;

    const startX = e.clientX;
    const startPosX = layer.pos_x;
    const startScaleX = Math.max(0.01, layer.scale_x ?? 1.0);
    const startScale = Math.max(0.01, layer.scale ?? 1.0);
    const startWidgetW = layer.widget_width ?? 420;
    const startWidthPercent = Math.max(1, (contentRect.width / containerRect.width) * 100);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaClientX = moveEvent.clientX - startX;

      if (layer.type === "widget") {
        const deltaStageX = (deltaClientX / containerRect.width) * 1920;
        const effectiveStageDelta = edge === "right" ? deltaStageX : -deltaStageX;
        const rawW = startWidgetW + effectiveStageDelta / startScale;
        const newWidgetW = Math.max(160, Math.min(1920, Math.round(rawW / 5) * 5));

        const actualDeltaPercentW = (((newWidgetW - startWidgetW) * startScale) / 1920) * 100;
        const deltaXCenter = edge === "right" ? actualDeltaPercentW / 2 : -actualDeltaPercentW / 2;
        const newPosX = Math.max(
          -50,
          Math.min(150, Math.round((startPosX + deltaXCenter) * 10) / 10)
        );

        onUpdateLayer(layer.id, {
          widget_width: newWidgetW,
          scale_x: 1.0,
          pos_x: newPosX,
        });
        return;
      }

      const deltaPercentX = (deltaClientX / containerRect.width) * 100;

      const effectiveDelta = edge === "right" ? deltaPercentX : -deltaPercentX;
      const ratio = 1 + effectiveDelta / startWidthPercent;
      let newScaleX = startScaleX * ratio;
      newScaleX = Math.max(0.1, Math.min(4.0, Math.round(newScaleX * 20) / 20));

      const actualMultiplier = newScaleX / startScaleX;
      const actualDeltaW = (actualMultiplier - 1) * startWidthPercent;
      const deltaXCenter = edge === "right" ? actualDeltaW / 2 : -actualDeltaW / 2;

      const newPosX = Math.max(
        -50,
        Math.min(150, Math.round((startPosX + deltaXCenter) * 10) / 10)
      );

      onUpdateLayer(layer.id, {
        scale_x: newScaleX,
        pos_x: newPosX,
      });
    };

    const onPointerUp = () => {
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // Height resizing (locks opposite edge in place)
  const handleResizeHeight = (
    e: React.PointerEvent,
    layer: OverlayLayer,
    edge: "top" | "bottom"
  ) => {
    if (layer.is_locked) return;
    e.preventDefault();
    e.stopPropagation();
    setIsInteracting(true);

    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();

    const layerEl = (e.currentTarget as HTMLElement).closest("[data-layer-id]") as HTMLElement;
    const contentEl = layerEl?.querySelector("img, div[data-text-content], div[data-widget-content]") || layerEl;
    const contentRect = contentEl ? contentEl.getBoundingClientRect() : containerRect;

    const startY = e.clientY;
    const startPosY = layer.pos_y;
    const startScaleY = Math.max(0.01, layer.scale_y ?? 1.0);
    const startScale = Math.max(0.01, layer.scale ?? 1.0);
    const startWidgetH = layer.widget_height ?? 600;
    const startHeightPercent = Math.max(1, (contentRect.height / containerRect.height) * 100);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaClientY = moveEvent.clientY - startY;

      if (layer.type === "widget") {
        const deltaStageY = (deltaClientY / containerRect.height) * 1080;
        const effectiveStageDelta = edge === "bottom" ? deltaStageY : -deltaStageY;
        const rawH = startWidgetH + effectiveStageDelta / startScale;
        const newWidgetH = Math.max(120, Math.min(1080, Math.round(rawH / 5) * 5));

        const actualDeltaPercentH = (((newWidgetH - startWidgetH) * startScale) / 1080) * 100;
        const deltaYCenter = edge === "bottom" ? actualDeltaPercentH / 2 : -actualDeltaPercentH / 2;
        const newPosY = Math.max(
          -50,
          Math.min(150, Math.round((startPosY + deltaYCenter) * 10) / 10)
        );

        onUpdateLayer(layer.id, {
          widget_height: newWidgetH,
          scale_y: 1.0,
          pos_y: newPosY,
        });
        return;
      }

      const deltaPercentY = (deltaClientY / containerRect.height) * 100;

      const effectiveDelta = edge === "bottom" ? deltaPercentY : -deltaPercentY;
      const ratio = 1 + effectiveDelta / startHeightPercent;
      let newScaleY = startScaleY * ratio;
      newScaleY = Math.max(0.1, Math.min(4.0, Math.round(newScaleY * 20) / 20));

      const actualMultiplier = newScaleY / startScaleY;
      const actualDeltaH = (actualMultiplier - 1) * startHeightPercent;
      const deltaYCenter = edge === "bottom" ? actualDeltaH / 2 : -actualDeltaH / 2;

      const newPosY = Math.max(
        -50,
        Math.min(150, Math.round((startPosY + deltaYCenter) * 10) / 10)
      );

      onUpdateLayer(layer.id, {
        scale_y: newScaleY,
        pos_y: newPosY,
      });
    };

    const onPointerUp = () => {
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // Drawing mode pointer handlers (1920x1080 stage coordinates)
  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (!isDrawingModeActive) return;
    e.preventDefault();
    e.stopPropagation();

    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left) / stageScale);
    const y = Math.round((e.clientY - rect.top) / stageScale);

    const isEraser = activeDrawingTool === "eraser";
    const eraserRadius = Math.max(32, (strokeWidth || 8) * 3);

    let lastEraseX = x;
    let lastEraseY = y;

    if (isEraser) {
      setLiveStroke(null);
      currentStrokeRef.current = null;
      setEraserPos({ x, y });
      onEraseDrawingAt?.(x, y, eraserRadius);
    } else {
      const newStroke: DrawingStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        tool: "pencil",
        points: [{ x, y }],
        color: strokeColor,
        width: strokeWidth,
        opacity: strokeOpacity,
      };
      currentStrokeRef.current = newStroke;
      setLiveStroke(newStroke);
    }

    const onDrawMove = (moveEvent: PointerEvent) => {
      if (!stageRef.current) return;
      const moveRect = stageRef.current.getBoundingClientRect();
      const currentX = Math.round((moveEvent.clientX - moveRect.left) / stageScale);
      const currentY = Math.round((moveEvent.clientY - moveRect.top) / stageScale);

      if (isEraser) {
        setEraserPos({ x: currentX, y: currentY });
        // Interpolate along the drag line so no strokes are skipped during rapid mouse moves
        const dx = currentX - lastEraseX;
        const dy = currentY - lastEraseY;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 14));
        for (let s = 1; s <= steps; s++) {
          const ix = Math.round(lastEraseX + (dx * s) / steps);
          const iy = Math.round(lastEraseY + (dy * s) / steps);
          onEraseDrawingAt?.(ix, iy, eraserRadius);
        }
        lastEraseX = currentX;
        lastEraseY = currentY;
      } else {
        if (currentStrokeRef.current) {
          currentStrokeRef.current.points.push({ x: currentX, y: currentY });
          setLiveStroke({ ...currentStrokeRef.current });
        }
      }
    };

    const onDrawUp = () => {
      window.removeEventListener("pointermove", onDrawMove);
      window.removeEventListener("pointerup", onDrawUp);

      if (!isEraser) {
        const finalStroke = currentStrokeRef.current;
        currentStrokeRef.current = null;
        setLiveStroke(null);
        if (finalStroke && finalStroke.points.length > 0 && onAddDrawingStroke) {
          onAddDrawingStroke(finalStroke);
        }
      }
    };

    window.addEventListener("pointermove", onDrawMove);
    window.addEventListener("pointerup", onDrawUp);
  };

  const visibleLayersCount = layers.filter((l) => l.is_visible).length;

  return (
    <div className="lux-card p-4 sm:p-5 flex flex-col space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center space-x-2.5">
          <div
            className="w-2.5 h-2.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--success)" }}
          />
          <h2
            className="text-sm font-bold tracking-wide uppercase flex items-center space-x-2"
            style={{ color: "var(--text-primary)" }}
          >
            <span>Lienzo OBS 1920x1080</span>
            <span
              className="text-xs px-2 py-0.5 rounded font-semibold"
              style={{
                fontFamily: "var(--font-mono)",
                backgroundColor: "var(--accent-subtle)",
                color: "var(--accent-bright)",
                border: "1px solid var(--border-accent)",
              }}
            >
              Escala 1:1
            </span>
          </h2>
        </div>

        <div className="flex items-center space-x-2">
          {isDrawingModeActive && (
            <span
              className="flex items-center space-x-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full animate-pulse"
              style={{
                backgroundColor: "var(--accent-subtle)",
                color: "var(--accent-bright)",
                border: "1px solid var(--border-accent)",
              }}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Modo Dibujo Activo</span>
              {!drawing?.is_visible && (
                <span
                  className="ml-1 text-[10px] font-medium px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: "rgba(212, 160, 60, 0.25)",
                    color: "var(--text-primary)",
                  }}
                >
                  Oculto en OBS
                </span>
              )}
            </span>
          )}

          {state.audio_status === "playing" && (
            <span
              className="flex items-center space-x-1 text-xs font-semibold px-2.5 py-0.5 rounded-full animate-pulse"
              style={{
                backgroundColor: "rgba(61, 158, 92, 0.12)",
                color: "var(--success)",
                border: "1px solid rgba(61, 158, 92, 0.35)",
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Audio Activo</span>
            </span>
          )}

          <span
            className="text-xs px-2.5 py-1 rounded-lg font-medium flex items-center space-x-1.5"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-body)",
              border: "1px solid var(--border-subtle)",
              fontFamily: "var(--font-mono)",
            }}
          >
            <Layers className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
            <span>{visibleLayersCount} en pantalla</span>
          </span>
        </div>
      </div>

      {/* 16:9 Outer Container */}
      <div
        ref={containerRef}
        onClick={(e) => {
          if (e.target === e.currentTarget && !isDrawingModeActive) {
            onSelectLayer(null);
          }
        }}
        className={`relative w-full aspect-[16/9] rounded-xl overflow-hidden shadow-2xl select-none ${
          isDrawingModeActive
            ? "cursor-crosshair"
            : isInteracting
            ? "cursor-grabbing"
            : "cursor-default"
        }`}
        style={{
          backgroundColor: "#0a0907",
          border: "1px solid var(--border-accent)",
          boxShadow: "0 0 28px rgba(212, 160, 60, 0.10), inset 0 1px 0 rgba(255, 248, 230, 0.08)",
          backgroundImage: `
            linear-gradient(45deg, #13110e 25%, transparent 25%),
            linear-gradient(-45deg, #13110e 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #13110e 75%),
            linear-gradient(-45deg, transparent 75%, #13110e 75%)
          `,
          backgroundSize: "24px 24px",
          backgroundPosition: "0 0, 0 12px, 12px -12px, -12px 0px",
        }}
      >
        {/* Exact 1920x1080 Virtual Stage scaled to fit the responsive preview box */}
        <div
          ref={stageRef}
          id="virtual-1080p-stage"
          onPointerDown={handleStagePointerDown}
          onPointerMove={(e) => {
            if (isDrawingModeActive && activeDrawingTool === "eraser" && stageRef.current) {
              const rect = stageRef.current.getBoundingClientRect();
              const curX = Math.round((e.clientX - rect.left) / stageScale);
              const curY = Math.round((e.clientY - rect.top) / stageScale);
              setEraserPos({ x: curX, y: curY });
            }
          }}
          onPointerLeave={() => {
            if (isDrawingModeActive) {
              setEraserPos(null);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDrawingModeActive) {
              onSelectLayer(null);
            }
          }}
          style={{
            width: "1920px",
            height: "1080px",
            transform: `scale(${stageScale})`,
            transformOrigin: "top left",
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "auto",
          }}
        >
          {/* Border of the 1920x1080 canvas */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ border: "2px solid rgba(212, 160, 60, 0.35)" }}
          />

          {/* Subtle Guidelines (Center & Thirds) */}
          <div className="absolute inset-0 pointer-events-none opacity-25">
            <div
              className="absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2"
              style={{ backgroundColor: "rgba(212, 160, 60, 0.55)" }}
            />
            <div
              className="absolute top-1/2 left-0 right-0 h-[2px] -translate-y-1/2"
              style={{ backgroundColor: "rgba(212, 160, 60, 0.55)" }}
            />
            <div className="absolute left-1/3 top-0 bottom-0 w-[1px] bg-stone-600/30 -translate-x-1/2" />
            <div className="absolute left-2/3 top-0 bottom-0 w-[1px] bg-stone-600/30 -translate-x-1/2" />
            <div className="absolute top-1/3 left-0 right-0 h-[1px] bg-stone-600/30 -translate-y-1/2" />
            <div className="absolute top-2/3 left-0 right-0 h-[1px] bg-stone-600/30 -translate-y-1/2" />
          </div>

          {/* Center Crosshair */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--text-muted)" }}
          >
            <Crosshair className="w-10 h-10 opacity-35" />
          </div>

          {/* Render All Layers (Images, Text Boxes & Widgets) at Exact 1920x1080 Dimensions */}
          {layers.map((layer, index) => {
            if (layer.type === "widget" && !layer.widget_url) return null;
            if (layer.type !== "text" && layer.type !== "widget" && !layer.image_url) return null;
            const isSelected = selectedLayer?.id === layer.id;
            const sx = (layer.scale ?? 1.0) * (layer.scale_x ?? 1.0);
            const sy = (layer.scale ?? 1.0) * (layer.scale_y ?? 1.0);
            const invSx = 1 / (sx || 1.0);
            const invSy = 1 / (sy || 1.0);

            return (
              <div
                key={layer.id}
                data-layer-id={layer.id}
                onPointerDown={(e) => handleLayerPointerDown(e, layer)}
                onClick={(e) => {
                  if (isDrawingModeActive || layer.is_locked) return;
                  e.stopPropagation();
                  onSelectLayer(layer.id);
                }}
                className={`absolute will-change-transform ${
                  isDrawingModeActive
                    ? "cursor-crosshair pointer-events-none"
                    : layer.is_locked
                    ? "cursor-default pointer-events-none"
                    : "cursor-grab active:cursor-grabbing pointer-events-auto"
                } ${layer.is_visible ? "opacity-100" : isSelected ? "opacity-85" : "opacity-40 grayscale"}`}
                style={{
                  left: `${(layer.pos_x / 100) * 1920}px`,
                  top: `${(layer.pos_y / 100) * 1080}px`,
                  transform: `translate(-50%, -50%) scale(${sx}, ${sy})`,
                  zIndex: getLayerZIndex(layer, index, isSelected),
                  width: "max-content",
                }}
              >
                {/* Bounding Box with Handles */}
                <div
                  className={`relative group rounded transition-all ${
                    isSelected
                      ? layer.is_visible && !layer.is_locked
                        ? "ring-2 ring-amber-400 shadow-2xl"
                        : "ring-2 ring-dashed ring-amber-400 shadow-2xl"
                      : !layer.is_visible
                      ? "ring-1 ring-dashed ring-stone-600/70"
                      : layer.is_locked
                      ? ""
                      : "hover:ring-1 hover:ring-amber-400/60"
                  }`}
                >
                  {/* Badges for hidden and/or locked layer when selected */}
                  {isSelected && (!layer.is_visible || layer.is_locked) && (
                    <div
                      style={{
                        transform: `scale(${invSx}, ${invSy})`,
                        transformOrigin: "bottom left",
                      }}
                      className="absolute -top-6 left-0 flex items-center gap-1 pointer-events-none whitespace-nowrap z-50"
                    >
                      {!layer.is_visible && (
                        <div className="text-[10px] bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded shadow uppercase tracking-wider flex items-center space-x-1">
                          <EyeOff className="w-2.5 h-2.5" />
                          <span>Oculto en OBS</span>
                        </div>
                      )}
                      {layer.is_locked && (
                        <div
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded shadow uppercase tracking-wider flex items-center space-x-1"
                          style={{
                            backgroundColor: "rgba(10, 9, 7, 0.92)",
                            border: "1px solid var(--border-accent)",
                            color: "var(--accent-bright)",
                          }}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Fijado</span>
                        </div>
                      )}
                    </div>
                  )}
                  {/* TEXT LAYER RENDERING */}
                  {layer.type === "text" ? (
                    <div
                      data-text-content="true"
                      style={{
                        opacity: layer.opacity,
                        fontFamily: layer.font_family || "Impact, sans-serif",
                        fontSize: `${layer.font_size || 48}px`,
                        fontWeight: layer.is_bold ? "bold" : "normal",
                        color: layer.text_color || "#FFFFFF",
                        textShadow: layer.text_shadow_color
                          ? `0 0 ${layer.text_shadow_blur || 4}px ${layer.text_shadow_color}, 0 2px ${layer.text_shadow_blur || 4}px ${layer.text_shadow_color}`
                          : "none",
                        lineHeight: layer.line_height ?? 1.2,
                        textAlign: layer.text_align || "center",
                        backgroundColor: layer.bg_color || "transparent",
                        padding:
                          layer.bg_color && layer.bg_color !== "transparent"
                            ? "8px 16px"
                            : "4px 8px",
                        borderRadius: "8px",
                        whiteSpace: "pre-wrap",
                        width: "max-content",
                        minWidth: "60px",
                        display: "inline-block",
                      }}
                      className="select-none pointer-events-none drop-shadow-xl"
                    >
                      {layer.text || "Texto"}
                    </div>
                  ) : layer.type === "widget" ? (
                    /* SOURCE CAPTURE IFRAME LAYER RENDERING */
                    <div
                      data-widget-content="true"
                      style={{
                        width: `${layer.widget_width ?? 420}px`,
                        height: `${layer.widget_height ?? 600}px`,
                        opacity: layer.opacity,
                        backgroundColor: layer.widget_bg || "transparent",
                        backdropFilter: layer.widget_blur ? "blur(12px)" : undefined,
                        WebkitBackdropFilter: layer.widget_blur ? "blur(12px)" : undefined,
                        borderRadius: `${layer.widget_radius ?? 12}px`,
                        overflow: "hidden",
                        border:
                          !isSelected && (layer.widget_bg || "transparent") === "transparent"
                            ? "1px dashed rgba(212, 160, 60, 0.45)"
                            : undefined,
                      }}
                      className="relative select-none"
                    >
                      {/* Live Source Iframe (pointer-events-none so dragging always works cleanly) */}
                      <iframe
                        key={`${layer.id}-${layer.widget_reload_id || 1}`}
                        src={layer.widget_url}
                        title={layer.name || "Fuente"}
                        allow="autoplay; encrypted-media"
                        className="w-full h-full border-0 bg-transparent pointer-events-none select-none"
                      />

                      {/* Subtle Preview Label (only visible in control preview, never in OBS) */}
                      <div
                        style={{
                          transform: `scale(${invSx}, ${invSy})`,
                          transformOrigin: "top right",
                          backgroundColor: "rgba(10, 9, 7, 0.82)",
                          border: "1px solid var(--border-accent)",
                          color: "var(--accent-bright)",
                        }}
                        className="absolute top-2 right-2 px-2 py-0.5 rounded text-[11px] font-semibold pointer-events-none flex items-center space-x-1 opacity-85"
                      >
                        <Globe className="w-3 h-3" />
                        <span>{layer.name || "Fuente"}</span>
                      </div>
                    </div>
                  ) : (
                    /* IMAGE LAYER RENDERING */
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={layer.image_url}
                      alt={layer.name || "Layer"}
                      style={{
                        opacity: layer.opacity,
                        maxWidth: "1920px",
                        maxHeight: "1080px",
                        display: "block",
                      }}
                      className="select-none pointer-events-none drop-shadow-xl"
                      draggable={false}
                    />
                  )}

                  {/* Resizing Handles when Selected (8 tiradores: 4 esquinas + 4 bordes de alto y ancho) */}
                  {isSelected && !isDrawingModeActive && !layer.is_locked && (
                    <>
                      {/* Top-Left Corner */}
                      <div
                        onPointerDown={(e) => handleResizeCorner(e, layer, "top-left")}
                        style={{
                          top: 0,
                          left: 0,
                          transform: `translate(-50%, -50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-5 h-5 hover:scale-110 border-2 rounded-full cursor-nwse-resize shadow-xl z-50 pointer-events-auto transition-transform"
                        title="Escala proporcional"
                      />

                      {/* Top-Right Corner */}
                      <div
                        onPointerDown={(e) => handleResizeCorner(e, layer, "top-right")}
                        style={{
                          top: 0,
                          right: 0,
                          transform: `translate(50%, -50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-5 h-5 hover:scale-110 border-2 rounded-full cursor-nesw-resize shadow-xl z-50 pointer-events-auto transition-transform"
                        title="Escala proporcional"
                      />

                      {/* Bottom-Left Corner */}
                      <div
                        onPointerDown={(e) => handleResizeCorner(e, layer, "bottom-left")}
                        style={{
                          bottom: 0,
                          left: 0,
                          transform: `translate(-50%, 50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-5 h-5 hover:scale-110 border-2 rounded-full cursor-nesw-resize shadow-xl z-50 pointer-events-auto transition-transform"
                        title="Escala proporcional"
                      />

                      {/* Bottom-Right Corner */}
                      <div
                        onPointerDown={(e) => handleResizeCorner(e, layer, "bottom-right")}
                        style={{
                          bottom: 0,
                          right: 0,
                          transform: `translate(50%, 50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-5 h-5 hover:scale-110 border-2 rounded-full cursor-nwse-resize shadow-xl z-50 pointer-events-auto transition-transform"
                        title="Escala proporcional"
                      />

                      {/* Top Edge Handle */}
                      <div
                        onPointerDown={(e) => handleResizeHeight(e, layer, "top")}
                        style={{
                          top: 0,
                          left: "50%",
                          transform: `translate(-50%, -50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-8 h-3.5 hover:scale-110 border-2 rounded-full cursor-ns-resize shadow-lg z-50 pointer-events-auto transition-transform"
                        title="Tirador de Alto (estirar/achicar vertical)"
                      />

                      {/* Bottom Edge Handle */}
                      <div
                        onPointerDown={(e) => handleResizeHeight(e, layer, "bottom")}
                        style={{
                          bottom: 0,
                          left: "50%",
                          transform: `translate(-50%, 50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-8 h-3.5 hover:scale-110 border-2 rounded-full cursor-ns-resize shadow-lg z-50 pointer-events-auto transition-transform"
                        title="Tirador de Alto (estirar/achicar vertical)"
                      />

                      {/* Left Edge Handle */}
                      <div
                        onPointerDown={(e) => handleResizeWidth(e, layer, "left")}
                        style={{
                          top: "50%",
                          left: 0,
                          transform: `translate(-50%, -50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-3.5 h-8 hover:scale-110 border-2 rounded-full cursor-ew-resize shadow-lg z-50 pointer-events-auto transition-transform"
                        title="Tirador de Ancho (estirar/achicar horizontal)"
                      />

                      {/* Right Edge Handle */}
                      <div
                        onPointerDown={(e) => handleResizeWidth(e, layer, "right")}
                        style={{
                          top: "50%",
                          right: 0,
                          transform: `translate(50%, -50%) scale(${invSx}, ${invSy})`,
                          transformOrigin: "center center",
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--text-primary)",
                        }}
                        className="absolute w-3.5 h-8 hover:scale-110 border-2 rounded-full cursor-ew-resize shadow-lg z-50 pointer-events-auto transition-transform"
                        title="Tirador de Ancho (estirar/achicar horizontal)"
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* SVG UNIFIED DRAWING LAYER (1920x1080 Stage) */}
          {drawing && (
            <svg
              className="absolute inset-0 w-[1920px] h-[1080px] pointer-events-none"
              viewBox="0 0 1920 1080"
              style={{
                opacity: drawing.is_visible
                  ? drawing.opacity
                  : isDrawingModeActive
                  ? Math.max(0.7, (drawing.opacity || 1.0) * 0.85)
                  : (drawing.opacity || 1.0) * 0.35,
                zIndex: 900,
              }}
            >
              {drawing.strokes?.map((stroke, idx) => {
                if (!stroke.points || stroke.points.length === 0) return null;
                const strokeKey = stroke.id ? `${stroke.id}-${idx}` : `stroke-${idx}`;
                if (stroke.points.length === 1) {
                  const p = stroke.points[0];
                  return (
                    <circle
                      key={strokeKey}
                      cx={p.x}
                      cy={p.y}
                      r={stroke.width / 2}
                      fill={stroke.color}
                      opacity={stroke.opacity}
                    />
                  );
                }
                const d = stroke.points.reduce(
                  (acc, pt, i) => `${acc} ${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`,
                  ""
                );
                return (
                  <path
                    key={strokeKey}
                    d={d}
                    fill="none"
                    stroke={stroke.color}
                    strokeWidth={stroke.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={stroke.opacity}
                  />
                );
              })}

              {/* Render active live stroke while drawing */}
              {liveStroke && liveStroke.points.length > 0 && (
                <>
                  {liveStroke.points.length === 1 ? (
                    <circle
                      cx={liveStroke.points[0].x}
                      cy={liveStroke.points[0].y}
                      r={liveStroke.width / 2}
                      fill={liveStroke.color}
                      opacity={liveStroke.opacity}
                    />
                  ) : (
                    <path
                      d={liveStroke.points.reduce(
                        (acc, pt, i) => `${acc} ${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`,
                        ""
                      )}
                      fill="none"
                      stroke={liveStroke.color}
                      strokeWidth={liveStroke.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={liveStroke.opacity}
                    />
                  )}
                </>
              )}
            </svg>
          )}

          {/* Visual Circular Eraser Cursor Ring following cursor in 1920x1080 stage */}
          {isDrawingModeActive && activeDrawingTool === "eraser" && eraserPos && (
            <div
              style={{
                left: `${eraserPos.x}px`,
                top: `${eraserPos.y}px`,
                width: `${Math.max(32, (strokeWidth || 8) * 3) * 2}px`,
                height: `${Math.max(32, (strokeWidth || 8) * 3) * 2}px`,
                transform: "translate(-50%, -50%)",
                zIndex: 950,
              }}
              className="absolute rounded-full border-2 border-rose-400 bg-rose-500/25 pointer-events-none shadow-lg ring-1 ring-white/60"
            />
          )}
        </div>
      </div>

      {/* Selected Layer Status & Action Bar */}
      {selectedLayer && !isDrawingModeActive && (
        <div
          className="flex items-center justify-between flex-wrap gap-2 pt-3 text-xs"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center space-x-2">
            <span className="font-medium text-xs" style={{ color: "var(--text-body)" }}>
              Capa seleccionada:
            </span>
            <span
              className="font-semibold px-2.5 py-0.5 rounded flex items-center space-x-1.5 text-xs"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-medium)",
                color: "var(--text-primary)",
              }}
            >
              {selectedLayer.type === "text" ? (
                <>
                  <Type className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                  <span>
                    {selectedLayer.text ? selectedLayer.text.slice(0, 20) : selectedLayer.name}
                  </span>
                </>
              ) : selectedLayer.type === "widget" ? (
                <>
                  <Globe className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                  <span>{selectedLayer.name || "Fuente"}</span>
                </>
              ) : (
                <span>
                  {(() => {
                    const imgLayers = layers.filter((l) => l.type !== "text" && l.type !== "widget");
                    const imgIdx = imgLayers.findIndex((l) => l.id === selectedLayer.id);
                    return `Imagen ${imgIdx >= 0 ? imgIdx + 1 : 1}`;
                  })()}
                </span>
              )}
            </span>
            <span
              className="text-xs"
              style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}
            >
              {selectedLayer.type === "text" ? (
                <>
                  X: {(selectedLayer.pos_x ?? 50).toFixed(0)}% • Y: {(selectedLayer.pos_y ?? 50).toFixed(0)}% • Fuente: {selectedLayer.font_size || 48}px
                </>
              ) : selectedLayer.type === "widget" ? (
                <>
                  X: {(selectedLayer.pos_x ?? 50).toFixed(0)}% • Y: {(selectedLayer.pos_y ?? 50).toFixed(0)}% • {Math.round(selectedLayer.widget_width ?? 420)}×{Math.round(selectedLayer.widget_height ?? 600)}px • Zoom: {(selectedLayer.scale ?? 1.0).toFixed(2)}x
                </>
              ) : (
                <>
                  X: {(selectedLayer.pos_x ?? 50).toFixed(0)}% • Y: {(selectedLayer.pos_y ?? 50).toFixed(0)}% • Ancho: {((selectedLayer.scale ?? 1.0) * (selectedLayer.scale_x ?? 1.0)).toFixed(2)}x • Alto: {((selectedLayer.scale ?? 1.0) * (selectedLayer.scale_y ?? 1.0)).toFixed(2)}x
                </>
              )}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onQuickPosition(50, 50)}
              disabled={Boolean(selectedLayer.is_locked)}
              className="btn btn-secondary btn-sm px-2.5 py-1 text-xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Centrar
            </button>

            <button
              onClick={() =>
                onLockToggle
                  ? onLockToggle(selectedLayer.id)
                  : onUpdateLayer(selectedLayer.id, { is_locked: !selectedLayer.is_locked })
              }
              className="flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
              style={
                selectedLayer.is_locked
                  ? {
                      backgroundColor: "var(--accent-subtle)",
                      color: "var(--accent-bright)",
                      border: "1px solid var(--border-accent)",
                    }
                  : {
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-body)",
                      border: "1px solid var(--border-subtle)",
                    }
              }
              title={
                selectedLayer.is_locked
                  ? "Desfijar capa (permitir mover)"
                  : "Fijar capa (bloquear posición)"
              }
            >
              {selectedLayer.is_locked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Fijado</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Fijar</span>
                </>
              )}
            </button>

            <button
              onClick={() => onVisibilityToggle(selectedLayer.id)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
              style={
                selectedLayer.is_visible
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
            >
              {selectedLayer.is_visible ? (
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

            {onDeleteLayer && (
              <button
                onClick={() => onDeleteLayer(selectedLayer.id)}
                className="p-1.5 rounded-lg transition-colors"
                style={{ color: "var(--danger)", backgroundColor: "var(--bg-surface)" }}
                title="Quitar esta capa del lienzo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
