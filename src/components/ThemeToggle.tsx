"use client";

import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme, useI18n } from "@/components/AppProviders";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = "" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const isLight = theme === "light";
  const label = isLight ? t.common.switchToDark : t.common.switchToLight;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`btn btn-secondary btn-sm px-2.5 py-2 flex-shrink-0 ${className}`}
    >
      {isLight ? (
        <Moon className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
      ) : (
        <Sun className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
      )}
    </button>
  );
}
