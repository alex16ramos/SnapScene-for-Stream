"use client";

import React, { useState } from "react";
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
      <header className="bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-40 px-4 lg:px-8 py-3.5">
        <div className="max-w-[1700px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Logo & Room Title */}
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Radio className="w-5 h-5 text-white animate-pulse-subtle" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-base font-bold text-white tracking-tight">
                  SnapScene
                </h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  OBS Control
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                    isConnected
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                      isConnected ? "bg-emerald-400 animate-ping" : "bg-amber-400"
                    }`}
                  />
                  {isConnected ? "Sincronizado" : "Conectando..."}
                </span>

                {isConnected && (
                  <span
                    className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all ${
                      moderatorsCount > 1
                        ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/30 animate-pulse-subtle"
                        : "bg-slate-800/80 text-slate-400 border-slate-700/60"
                    }`}
                    title={
                      moderatorsCount > 1
                        ? `${moderatorsCount} personas interactuando en simultáneo en esta sala`
                        : "1 persona conectada a esta sala"
                    }
                  >
                    <Users className="w-3 h-3 text-indigo-400" />
                    <span>
                      {moderatorsCount > 1
                        ? `${moderatorsCount} en vivo`
                        : "1 moderador"}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Sala: <span className="text-slate-200 font-semibold">{room}</span>
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center flex-wrap gap-2">
            {/* Copy OBS Browser Source URL */}
            <button
              onClick={copyOverlayUrl}
              className="inline-flex items-center space-x-1.5 text-xs font-medium px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg border border-slate-700/80 transition-all shadow-sm"
              title="Copiar URL para añadir como Fuente de Navegador en OBS Studio"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-semibold">¡URL Copiada!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copiar Link OBS</span>
                </>
              )}
            </button>

            {/* Open Overlay in new tab */}
            <a
              href={`/overlay/${room}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1 text-xs font-medium px-2.5 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700/60 transition-all"
              title="Abrir vista de overlay en pestaña externa"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver Overlay</span>
            </a>

            {/* OBS Guide Modal Trigger */}
            <button
              onClick={() => setShowObsHelp(true)}
              className="inline-flex items-center space-x-1 text-xs font-medium px-2.5 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg border border-slate-700/60 transition-all"
              title="Instrucciones para configurar en OBS Studio"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Guía OBS</span>
            </button>

            {/* Panic Button */}
            <button
              onClick={onPanic}
              className="inline-flex items-center space-x-2 text-xs font-bold px-4 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-lg shadow-lg shadow-rose-600/30 active:scale-95 transition-all"
              title="Detener audios y ocultar todas las imágenes en pantalla de inmediato"
            >
              <AlertOctagon className="w-4 h-4 animate-bounce" />
              <span>LIMPIAR TODO</span>
            </button>
          </div>
        </div>
      </header>

      {/* OBS Configuration Guide Modal */}
      {showObsHelp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setShowObsHelp(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2.5 bg-indigo-500/10 rounded-xl text-indigo-400 border border-indigo-500/20">
                <HelpCircle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">
                Cómo agregar a OBS Studio
              </h3>
            </div>

            <ol className="space-y-3 text-sm text-slate-300 list-decimal list-inside mb-6">
              <li>
                En OBS Studio, dirígete al panel de <strong>Fuentes</strong> y presiona{" "}
                <strong>+</strong>.
              </li>
              <li>
                Selecciona <strong>Navegador (Browser Source)</strong> y ponle un nombre (ej. <em>SnapScene Overlay</em>).
              </li>
              <li>
                En la casilla <strong>URL</strong>, pega el siguiente enlace:
                <div className="mt-1 p-2 bg-slate-950 rounded border border-slate-800 font-mono text-xs text-indigo-400 break-all select-all">
                  {getOverlayUrl()}
                </div>
              </li>
              <li>
                Configura el <strong>Ancho (Width): 1920</strong> y el{" "}
                <strong>Alto (Height): 1080</strong>.
              </li>
              <li className="flex items-start space-x-2">
                <Volume2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Controlar audio:</strong> Marca la casilla <em>"Controlar audio a través de OBS"</em> si deseas ver la barra de volumen del overlay en el Mezclador de audio de OBS.
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowObsHelp(false)}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
