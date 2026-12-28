"use client";

import React, { useState, useEffect } from "react";
import { Lock, ShieldAlert, Eye, EyeOff, ArrowRight, Sparkles } from "lucide-react";
import { useI18n } from "@/components/AppProviders";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PasswordGateProps {
  room: string;
  onAuthenticated: (token: string) => void;
}

export function PasswordGate({ room, onAuthenticated }: PasswordGateProps) {
  const { t } = useI18n();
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
        throw new Error(data.message || t.passwordGate.invalidPassword);
      }

      localStorage.setItem(`snapscene_auth_${room}`, data.token);
      onAuthenticated(data.token);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.passwordGate.authError;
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

      {/* Top-right theme toggle */}
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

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
              {isCreatingRoom ? t.passwordGate.createTitle : t.passwordGate.accessTitle}
            </h1>
          </div>
        </div>

        <p className="text-sm mb-6 leading-relaxed" style={{ color: "var(--text-body)" }}>
          {isCreatingRoom ? t.passwordGate.createDesc : t.passwordGate.accessDesc}
        </p>

        {error && (
          <div
            className="mb-4 p-3 rounded-xl flex items-center space-x-2 text-sm animate-fade-in"
            style={{
              backgroundColor: "var(--danger-bg)",
              border: "1px solid rgba(200, 56, 90, 0.35)",
              color: "var(--danger-text)",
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
              {isCreatingRoom ? t.passwordGate.choosePassword : t.passwordGate.accessPassword}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isCreatingRoom
                    ? t.passwordGate.createPlaceholder
                    : t.passwordGate.accessPlaceholder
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
                aria-label={
                  showPassword ? t.passwordGate.hidePassword : t.passwordGate.showPassword
                }
                title={showPassword ? t.passwordGate.hidePassword : t.passwordGate.showPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md transition-colors hover:opacity-90"
                style={{ color: showPassword ? "var(--accent-bright)" : "var(--text-muted)" }}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !password}
            className="btn btn-primary w-full"
          >
            <span>
              {loading
                ? isCreatingRoom
                  ? t.passwordGate.creating
                  : t.passwordGate.verifying
                : isCreatingRoom
                ? t.passwordGate.createBtn
                : t.passwordGate.unlockBtn}
            </span>
            <ArrowRight className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
          </button>
        </form>
      </div>
    </div>
  );
}
