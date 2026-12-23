"use client";

import React, { useState, useEffect } from "react";
import { Lock, ShieldAlert, Eye, EyeOff, ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";

interface PasswordGateProps {
  room: string;
  onAuthenticated: (token: string) => void;
}

export function PasswordGate({ room, onAuthenticated }: PasswordGateProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      <div className="hero-orb" />

      <div className="w-full max-w-md lux-card featured p-6 sm:p-8 relative z-10">
        <div className="flex items-center space-x-3 mb-5">
          <div
            className="p-3 rounded-[10px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-accent)",
              color: "var(--accent-bright)",
            }}
          >
            {isCreatingRoom ? <Sparkles className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {isCreatingRoom ? "Crear Contraseña de Sala" : "Panel de Control"}
            </h1>
          </div>
        </div>

        <p className="text-sm mb-6 leading-relaxed" style={{ color: "var(--text-body)" }}>
          {isCreatingRoom
            ? "Esta sala aún no tiene contraseña registrada. Define una clave para protegerla y compartir el control con tus moderadores."
            : "Ingresa la contraseña de moderación para administrar las capas y sonidos en vivo de esta sala."}
        </p>

        {error && (
          <div
            className="mb-4 p-3 rounded-xl flex items-center space-x-2 text-sm animate-fade-in"
            style={{
              backgroundColor: "rgba(200, 56, 90, 0.12)",
              border: "1px solid rgba(200, 56, 90, 0.35)",
              color: "#f8dce2",
            }}
          >
            <ShieldAlert className="w-4 h-4 flex-shrink-0" style={{ color: "var(--danger)" }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-widest mb-2"
              style={{ color: "var(--text-body)", fontFamily: "var(--font-mono)" }}
            >
              {isCreatingRoom ? "Elegir Contraseña" : "Contraseña de Acceso"}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isCreatingRoom
                    ? "Crea tu contraseña..."
                    : "Ingresa la contraseña..."
                }
                autoFocus
                required
                className="w-full rounded-[10px] px-4 py-3 text-sm focus:outline-none transition-all pr-11"
                style={{
                  backgroundColor: "var(--bg-base)",
                  border: "1px solid var(--border-medium)",
                  color: "var(--text-primary)",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md transition-colors hover:opacity-90"
                style={{ color: showPassword ? "var(--accent-bright)" : "var(--text-muted)" }}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {isCreatingRoom && (
              <p
                className="text-[11px] mt-2 flex items-center space-x-1.5"
                style={{ color: "var(--success)" }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Admite letras, números y símbolos de cualquier longitud.</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !password}
            className="btn btn-primary w-full"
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
            <ArrowRight className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
          </button>
        </form>
      </div>
    </div>
  );
}
