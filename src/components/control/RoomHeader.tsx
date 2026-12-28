"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  AlertOctagon,
  ExternalLink,
  HelpCircle,
  X,
  Volume2,
  Users,
} from "lucide-react";
import { useI18n } from "@/components/AppProviders";
import { ThemeToggle } from "@/components/ThemeToggle";

interface RoomHeaderProps {
  room: string;
  isConnected: boolean;
  moderatorsCount?: number;
  onPanic: () => void;
}

export function RoomHeader({ room, isConnected, moderatorsCount = 1, onPanic }: RoomHeaderProps) {
  const { t } = useI18n();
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
          backgroundColor: "var(--header-bg)",
          backdropFilter: "blur(16px) saturate(1.4)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="max-w-[1780px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Logo & Room Title */}
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="w-10 h-10 p-1 rounded-[10px] overflow-hidden flex items-center justify-center transition-transform hover:scale-105"
              style={{
                backgroundColor: "#161412",
                border: "1px solid var(--border-accent)",
                boxShadow: "0 0 16px rgba(212, 160, 60, 0.18)",
              }}
              title={t.roomHeader.backHomeTitle}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="SnapScene"
                className="w-full h-full object-contain"
              />
            </Link>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1
                  className="text-base font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  SnapScene
                </h1>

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
                  {isConnected ? t.roomHeader.online : t.roomHeader.connecting}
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
                        ? t.roomHeader.liveCountTooltip(moderatorsCount)
                        : t.roomHeader.oneModeratorTooltip
                    }
                  >
                    <Users className="w-3 h-3" style={{ color: "var(--accent)" }} />
                    <span>
                      {moderatorsCount > 1
                        ? t.roomHeader.liveCount(moderatorsCount)
                        : t.roomHeader.oneModerator}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center flex-wrap gap-2">
            {/* Copy OBS Browser Source URL */}
            <button
              onClick={copyOverlayUrl}
              className="btn btn-secondary btn-sm"
              title={t.roomHeader.copyObsTitle}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: "var(--success)" }} />
                  <span style={{ color: "var(--success)" }}>{t.roomHeader.urlCopied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                  <span>{t.roomHeader.copyObsLink}</span>
                </>
              )}
            </button>

            {/* Open Overlay in new tab */}
            <a
              href={`/overlay/${room}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              title={t.roomHeader.viewOverlayTitle}
            >
              <ExternalLink className="w-3.5 h-3.5" style={{ color: "var(--text-body)" }} />
              <span className="hidden sm:inline">{t.roomHeader.viewOverlay}</span>
            </a>

            {/* OBS Guide Modal Trigger */}
            <button
              onClick={() => setShowObsHelp(true)}
              className="btn btn-secondary btn-sm"
              title={t.roomHeader.obsGuideTitle}
            >
              <HelpCircle className="w-3.5 h-3.5" style={{ color: "var(--text-body)" }} />
              <span className="hidden sm:inline">{t.roomHeader.obsGuide}</span>
            </button>

            {/* Panic Button */}
            <button
              onClick={onPanic}
              className="btn btn-danger btn-sm"
              title={t.roomHeader.clearAllTitle}
            >
              <AlertOctagon className="w-4 h-4" />
              <span>{t.roomHeader.clearAll}</span>
            </button>

            {/* Theme Toggle at top-right */}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* OBS Configuration Guide Modal */}
      {showObsHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: "var(--modal-backdrop)", backdropFilter: "blur(8px)" }}
        >
          <div className="lux-card featured max-w-lg w-full p-6 sm:p-7 relative">
            <button
              onClick={() => setShowObsHelp(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg transition-colors"
              style={{ color: "var(--text-body)" }}
            >
              <X className="w-5 h-5" />
            </button>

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
                {t.roomHeader.modal.title}
              </h3>
            </div>

            <ol
              className="space-y-3 text-sm list-decimal list-inside mb-6 leading-relaxed"
              style={{ color: "var(--text-body)" }}
            >
              <li>
                {t.roomHeader.modal.step1Prefix}
                <strong style={{ color: "var(--text-primary)" }}>
                  {t.roomHeader.modal.step1Sources}
                </strong>
                {t.roomHeader.modal.step1Mid}
                <strong style={{ color: "var(--text-primary)" }}>+</strong>.
              </li>
              <li>
                {t.roomHeader.modal.step2Prefix}
                <strong style={{ color: "var(--text-primary)" }}>
                  {t.roomHeader.modal.step2Source}
                </strong>
                {t.roomHeader.modal.step2Suffix}
              </li>
              <li>
                {t.roomHeader.modal.step3Prefix}
                <strong style={{ color: "var(--text-primary)" }}>
                  {t.roomHeader.modal.step3Url}
                </strong>
                {t.roomHeader.modal.step3Suffix}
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
                {t.roomHeader.modal.step4Prefix}
                <strong style={{ color: "var(--text-primary)" }}>
                  {t.roomHeader.modal.step4Width}
                </strong>
                {t.roomHeader.modal.step4And}
                <strong style={{ color: "var(--text-primary)" }}>
                  {t.roomHeader.modal.step4Height}
                </strong>
                .
              </li>
              <li className="flex items-start space-x-2">
                <Volume2
                  className="w-4 h-4 flex-shrink-0 mt-0.5"
                  style={{ color: "var(--success)" }}
                />
                <span>
                  <strong style={{ color: "var(--text-primary)" }}>
                    {t.roomHeader.modal.step5Title}
                  </strong>
                  {t.roomHeader.modal.step5Mid}
                  <em>{t.roomHeader.modal.step5Checkbox}</em>
                  {t.roomHeader.modal.step5Suffix}
                </span>
              </li>
            </ol>

            <button onClick={() => setShowObsHelp(false)} className="btn btn-primary w-full">
              {t.roomHeader.modal.understood}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
