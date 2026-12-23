"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  Radio,
  AlertOctagon,
  ExternalLink,
  HelpCircle,
  X,
  Volume2,
  Users,
} from "lucide-react";

interface RoomHeaderProps {
  room: string;
  isConnected: boolean;
  moderatorsCount?: number;
  onPanic: () => void;
}

export function RoomHeader({ room, isConnected, moderatorsCount = 1, onPanic }: RoomHeaderProps) {
  const [copied, setCopied] = useState(false);
  const [showObsHelp, setShowObsHelp] = useState(false);

  const getOverlayUrl = () => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/overlay/${room}`;
    }
    return `/overlay/${room}`;
  };

  const copyOverlayUrl = async () => {
    try {
      await navigator.clipboard.writeText(getOverlayUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 px-4 lg:px-8 py-3"
        style={{
          backgroundColor: "rgba(10, 9, 7, 0.86)",
          backdropFilter: "blur(16px) saturate(1.4)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="max-w-[1780px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Logo & Room Title */}
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-[10px] flex items-center justify-center transition-transform hover:scale-105"
              style={{
                backgroundColor: "var(--bg-card)",
                border: "1px solid var(--border-accent)",
                boxShadow: "0 0 16px rgba(212, 160, 60, 0.18)",
              }}
              title="Volver al inicio"
            >
              <Radio className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
            </Link>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-base font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
                  SnapScene
                </h1>
                <span
                  className="text-[11px] font-medium"
                  style={{ fontFamily: "var(--font-mono)", color: "var(--accent)" }}
                >
                  [CONTROL OBS]
                </span>

                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style={
                    isConnected
                      ? {
                          backgroundColor: "rgba(61, 158, 92, 0.10)",
                          color: "var(--success)",
                          border: "1px solid rgba(61, 158, 92, 0.25)",
                          fontFamily: "var(--font-mono)",
                        }
                      : {
                          backgroundColor: "rgba(212, 160, 60, 0.10)",
                          color: "var(--accent-bright)",
                          border: "1px solid var(--border-accent)",
                          fontFamily: "var(--font-mono)",
                        }
                  }
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                      isConnected ? "animate-ping" : ""
                    }`}
                    style={{ backgroundColor: isConnected ? "var(--success)" : "var(--accent)" }}
                  />
                  {isConnected ? "EN LÍNEA" : "CONECTANDO..."}
                </span>

                {isConnected && (
                  <span
                    className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      color: moderatorsCount > 1 ? "var(--accent-bright)" : "var(--text-body)",
                      border:
                        moderatorsCount > 1
                          ? "1px solid var(--border-accent)"
                          : "1px solid var(--border-subtle)",
                    }}
                    title={
                      moderatorsCount > 1
                        ? `${moderatorsCount} personas operando en simultáneo en esta sala`
                        : "1 moderador conectado"
                    }
                  >
                    <Users className="w-3 h-3" style={{ color: "var(--accent)" }} />
                    <span>
                      {moderatorsCount > 1 ? `${moderatorsCount} en vivo` : "1 moderador"}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                SALA // <span style={{ color: "var(--text-primary)" }}>{room}</span>
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center flex-wrap gap-2">
            {/* Copy OBS Browser Source URL */}
            <button
              onClick={copyOverlayUrl}
              className="btn btn-secondary btn-sm"
              title="Copiar URL para añadir como Fuente de Navegador en OBS Studio"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: "var(--success)" }} />
                  <span style={{ color: "var(--success)" }}>URL Copiada</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                  <span>Copiar Link OBS</span>
                </>
              )}
            </button>

            {/* Open Overlay in new tab */}
            <a
              href={`/overlay/${room}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              title="Abrir vista de overlay en pestaña externa"
            >
              <ExternalLink className="w-3.5 h-3.5" style={{ color: "var(--text-body)" }} />
              <span className="hidden sm:inline">Ver Overlay</span>
            </a>

            {/* OBS Guide Modal Trigger */}
            <button
              onClick={() => setShowObsHelp(true)}
              className="btn btn-secondary btn-sm"
              title="Instrucciones para configurar en OBS Studio"
            >
              <HelpCircle className="w-3.5 h-3.5" style={{ color: "var(--text-body)" }} />
              <span className="hidden sm:inline">Guía OBS</span>
            </button>

            {/* Panic Button */}
            <button
              onClick={onPanic}
              className="btn btn-danger btn-sm"
              title="Silenciar audios y ocultar todas las capas en pantalla de inmediato"
            >
              <AlertOctagon className="w-4 h-4" />
              <span>LIMPIAR TODO</span>
            </button>
          </div>
        </div>
      </header>

      {/* OBS Configuration Guide Modal */}
      {showObsHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: "rgba(5, 4, 3, 0.85)", backdropFilter: "blur(8px)" }}
        >
          <div className="lux-card featured max-w-lg w-full p-6 sm:p-7 relative">
            <button
              onClick={() => setShowObsHelp(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg transition-colors"
              style={{ color: "var(--text-body)" }}
            >
              <X className="w-5 h-5" />
            </button>

            <span className="section-label">[Guía OBS Studio]</span>

            <div className="flex items-center space-x-3 mb-4">
              <div
                className="p-2.5 rounded-[10px]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-accent)",
                  color: "var(--accent-bright)",
                }}
              >
                <HelpCircle className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                Cómo conectar en OBS Studio
              </h3>
            </div>

            <ol
              className="space-y-3 text-sm list-decimal list-inside mb-6 leading-relaxed"
              style={{ color: "var(--text-body)" }}
            >
              <li>
                En OBS Studio, abre el panel de <strong style={{ color: "var(--text-primary)" }}>Fuentes</strong> y presiona{" "}
                <strong style={{ color: "var(--text-primary)" }}>+</strong>.
              </li>
              <li>
                Selecciona <strong style={{ color: "var(--text-primary)" }}>Navegador (Browser Source)</strong> y asigna un nombre.
              </li>
              <li>
                En el campo <strong style={{ color: "var(--text-primary)" }}>URL</strong>, pega el siguiente enlace:
                <div
                  className="mt-2 p-2.5 rounded-lg text-xs break-all select-all"
                  style={{
                    backgroundColor: "var(--bg-base)",
                    border: "1px solid var(--border-medium)",
                    fontFamily: "var(--font-mono)",
                    color: "var(--accent-bright)",
                  }}
                >
                  {getOverlayUrl()}
                </div>
              </li>
              <li>
                Configura <strong style={{ color: "var(--text-primary)" }}>Ancho: 1920</strong> y{" "}
                <strong style={{ color: "var(--text-primary)" }}>Alto: 1080</strong>.
              </li>
              <li className="flex items-start space-x-2">
                <Volume2 className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "var(--success)" }} />
                <span>
                  <strong style={{ color: "var(--text-primary)" }}>Controlar audio:</strong> Marca{" "}
                  <em>&quot;Controlar audio a través de OBS&quot;</em> si quieres gestionar el volumen desde tu mezclador.
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowObsHelp(false)}
              className="btn btn-primary w-full"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
