"use client";

import React, { useState, useEffect } from "react";
import { Lock, ShieldAlert, KeyRound, ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";

interface PasswordGateProps {
  room: string;
  onAuthenticated: (token: string) => void;
}

export function PasswordGate({ room, onAuthenticated }: PasswordGateProps) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);

  useEffect(() => {
    async function checkRoomStatus() {
      try {
        const res = await fetch(`/api/auth?room=${encodeURIComponent(room)}`);
        if (res.ok) {
          const data = await res.json();
          setHasPassword(Boolean(data.has_password));
        }
      } catch {
        // Fallback
      }
    }
    checkRoomStatus();
  }, [room]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Contraseña inválida");
      }

      // Store room token in localStorage for client persistence
      localStorage.setItem(`snapscene_auth_${room}`, data.token);
      onAuthenticated(data.token);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error de autenticación";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const isCreatingRoom = hasPassword === false;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center space-x-3 mb-6">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
            {isCreatingRoom ? <Sparkles className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              {isCreatingRoom ? "Crear Contraseña de Sala" : "Panel Protegido"}
            </h1>
            <p className="text-sm text-slate-400">
              Sala: <span className="font-mono text-indigo-400 font-semibold">{room}</span>
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-400 mb-6">
          {isCreatingRoom
            ? "Esta sala no tiene contraseña registrada todavía. Define la contraseña que usarás para protegerla y moderarla (admite cualquier longitud y tipo de caracteres)."
            : "Ingresa la contraseña de moderación para acceder al panel de control de esta sala."}
        </p>

        {error && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center space-x-2 text-rose-400 text-sm animate-fade-in">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              {isCreatingRoom ? "Elegir Contraseña para la Sala" : "Contraseña de Acceso"}
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isCreatingRoom
                    ? "Crea tu contraseña (cualquier longitud)..."
                    : "Ingresa la contraseña..."
                }
                autoFocus
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all pr-10"
              />
              <KeyRound className="absolute right-3 top-3.5 w-5 h-5 text-slate-500" />
            </div>

            {isCreatingRoom && (
              <p className="text-[11px] text-emerald-400/90 mt-2 flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Sin límites de caracteres: letras, números, símbolos y cualquier longitud.</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-medium py-3 rounded-xl shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50"
          >
            <span>
              {loading
                ? isCreatingRoom
                  ? "Creando sala..."
                  : "Verificando..."
                : isCreatingRoom
                ? "Crear Sala y Desbloquear"
                : "Desbloquear Panel"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
