"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Radio,
  Sliders,
  Music,
  ShieldCheck,
  Zap,
  ArrowRight,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Layers,
} from "lucide-react";
import { sanitizeRoomName } from "@/lib/utils";

export default function HomePage() {
  const [roomInput, setRoomInput] = useState("mi-canal");
  const [copiedOverlay, setCopiedOverlay] = useState(false);

  const cleanRoom = sanitizeRoomName(roomInput) || "mi-canal";

  const generateRandomRoom = () => {
    const adjectives = ["epic", "live", "turbo", "hyper", "neon", "retro", "stream"];
    const nouns = ["scene", "overlay", "cast", "studio", "zone", "flow", "alert"];
    const num = Math.floor(100 + Math.random() * 900);
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    setRoomInput(`${adj}-${noun}-${num}`);
  };

  const copyOverlayLink = async () => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/overlay/${cleanRoom}`;
      await navigator.clipboard.writeText(url);
      setCopiedOverlay(true);
      setTimeout(() => setCopiedOverlay(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white">
      {/* Background radial effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-violet-600/15 rounded-full blur-[120px]" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-emerald-600/10 rounded-full blur-[120px]" />
      </div>

      {/* Navbar */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white">
                SnapScene
              </span>
              <span className="text-indigo-400 font-semibold text-xs ml-1.5 px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20">
                for Stream
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href={`/control/${cleanRoom}`}
              className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors"
            >
              Demo en Vivo
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-16 text-center">
        {/* Pill Tag */}
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-medium mb-6 animate-fade-in">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>Overlays Remotos en Tiempo Real para OBS Studio</span>
        </div>

        {/* Title */}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight sm:leading-tight">
          Controla tus Overlays de OBS{" "}
          <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
            al Instante desde la Web
          </span>
        </h1>

        <p className="mt-4 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto">
          Sube imágenes, dispara GIFs animados, reproduce alertas y música de fondo
          en tu transmisión con sincronización por WebSockets de Supabase y fondo 100% transparente.
        </p>

        {/* Room Launcher Card */}
        <div className="mt-10 max-w-xl mx-auto bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-2xl backdrop-blur-xl">
          <div className="text-left mb-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Crea o Ingresa a una Sala de Transmisión
            </label>
            <div className="flex items-center space-x-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-3 text-xs text-slate-500 font-mono">
                  snapscene.stream/
                </span>
                <input
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="nombre-de-tu-sala"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-36 pr-4 py-2.5 text-sm font-mono text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <button
                type="button"
                onClick={generateRandomRoom}
                className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium border border-slate-700/80 transition-colors"
                title="Generar nombre aleatorio"
              >
                Aleatorio
              </button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Link
              href={`/control/${cleanRoom}`}
              className="flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-semibold text-sm shadow-lg shadow-indigo-500/25 transition-all"
            >
              <span>Abrir Panel de Control</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              onClick={copyOverlayLink}
              className="flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-sm font-semibold transition-all"
            >
              {copiedOverlay ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">¡Link OBS Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>Copiar Link para OBS</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Protegido con contraseña por sala</span>
            </span>
            <Link
              href={`/overlay/${cleanRoom}`}
              target="_blank"
              className="flex items-center space-x-1 text-indigo-400 hover:text-indigo-300"
            >
              <span>Ver overlay en vivo</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Feature Grid */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3 border border-indigo-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Fondo 100% Transparente
            </h3>
            <p className="text-xs text-slate-400">
              Diseñado con resolución nativa de 1920x1080 sin scrollbars ni elementos visibles para OBS Browser Source.
            </p>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3 border border-emerald-500/20">
              <Sliders className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Sliders & Lienzo 16:9 en Vivo
            </h3>
            <p className="text-xs text-slate-400">
              Ajusta la posición (X/Y), opacidad y escala con arrastre directo o controles milimétricos en tiempo real.
            </p>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center mb-3 border border-violet-500/20">
              <Music className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              Efectos de Audio & Soundboard
            </h3>
            <p className="text-xs text-slate-400">
              Dispara sonidos de alerta, memes y música con regulador de volumen y bucle ejecutado dentro de la fuente de OBS.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500 relative z-10">
        <p>
          SnapScene for Stream • Desarrollado con Next.js App Router, Tailwind CSS, Supabase Realtime y Storage.
        </p>
      </footer>
    </div>
  );
}
