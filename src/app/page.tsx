"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Copy,
  Check,
  ChevronDown,
  Shuffle,
  Layers,
  Globe,
  Volume2,
  PenTool,
  Type,
  Monitor,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { sanitizeRoomName } from "@/lib/utils";
import { useI18n } from "@/components/AppProviders";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LOCALE_OPTIONS } from "@/lib/i18n";

type RoomCheckStatus =
  | "idle"
  | "invalid"
  | "checking"
  | "available"
  | "taken"
  | "reserved"
  | "error";

export default function HomePage() {
  const router = useRouter();
  const { locale, setLocale, t } = useI18n();
  const [roomInput, setRoomInput] = useState("");
  const [roomStatus, setRoomStatus] = useState<RoomCheckStatus>("idle");
  const [checkedRoom, setCheckedRoom] = useState<string>("");
  const [checkTrigger, setCheckTrigger] = useState(0);
  const [copiedOverlay, setCopiedOverlay] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [wordAnimPhase, setWordAnimPhase] = useState<"in" | "out">("in");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const cleanRoom = sanitizeRoomName(roomInput);
  const isVerifiedMatch = Boolean(cleanRoom) && checkedRoom === cleanRoom;
  const canOpenRoom =
    isVerifiedMatch && (roomStatus === "available" || roomStatus === "taken");
  const canCopyLink =
    Boolean(cleanRoom) &&
    cleanRoom.length >= 2 &&
    /[a-z0-9]/.test(cleanRoom) &&
    roomStatus !== "reserved";

  // Debounced real-time room name verification
  useEffect(() => {
    if (!cleanRoom) {
      setRoomStatus("idle");
      setCheckedRoom("");
      return;
    }

    if (cleanRoom.length < 2 || !/[a-z0-9]/.test(cleanRoom)) {
      setRoomStatus("invalid");
      setCheckedRoom(cleanRoom);
      return;
    }

    if (cleanRoom === "demo") {
      setRoomStatus("reserved");
      setCheckedRoom("demo");
      return;
    }

    const controller = new AbortController();
    setRoomStatus("checking");

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/room/check?room=${encodeURIComponent(cleanRoom)}`,
          { cache: "no-store", signal: controller.signal }
        );
        const data = await res.json();

        if (!res.ok || !data?.success) {
          setRoomStatus("error");
          return;
        }

        if (data.reserved) {
          setRoomStatus("reserved");
          setCheckedRoom(cleanRoom);
        } else if (data.invalid) {
          setRoomStatus("invalid");
          setCheckedRoom(cleanRoom);
        } else if (data.exists) {
          setRoomStatus("taken");
          setCheckedRoom(cleanRoom);
        } else {
          setRoomStatus("available");
          setCheckedRoom(cleanRoom);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setRoomStatus("error");
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cleanRoom, checkTrigger]);

  // Navbar blur on scroll
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Cycling headline word animation
  useEffect(() => {
    const interval = setInterval(() => {
      setWordAnimPhase("out");
      setTimeout(() => {
        setWordIdx((prev) => (prev + 1) % t.home.hero.cyclingWords.length);
        setWordAnimPhase("in");
      }, 300);
    }, 2800);
    return () => clearInterval(interval);
  }, [t.home.hero.cyclingWords.length]);

  // Scroll reveal + numeric countup animations (suffix stays React-managed for instant i18n)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const revealEls = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          const delay = Number(el.dataset.delay || 0);
          setTimeout(() => el.classList.add("visible"), delay);
          obs.unobserve(el);
        });
      },
      { threshold: 0.08 }
    );

    revealEls.forEach((el) => {
      const siblings = el.parentElement
        ? Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"))
        : [];
      if (!el.dataset.delay && siblings.length > 1) {
        el.dataset.delay = String(siblings.indexOf(el) * 90);
      }
      obs.observe(el);
    });

    const countEls = Array.from(root.querySelectorAll<HTMLElement>("[data-countup]"));
    const countObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          const target = parseFloat(el.dataset.countup || "0");
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min((now - start) / 1600, 1);
            const ease = 1 - Math.pow(1 - p, 3);
            el.textContent = String(Math.floor(ease * target));
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = String(target);
          };
          requestAnimationFrame(tick);
          countObs.unobserve(el);
        });
      },
      { threshold: 0.35 }
    );
    countEls.forEach((el) => countObs.observe(el));

    return () => {
      obs.disconnect();
      countObs.disconnect();
    };
  }, []);

  const generateRandomRoom = () => {
    const adjectives = ["aura", "live", "prime", "stage", "velvet", "studio", "nova"];
    const nouns = ["scene", "overlay", "cast", "frame", "deck", "stream", "room"];
    const num = Math.floor(100 + Math.random() * 900);
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    setRoomInput(`${adj}-${noun}-${num}`);
  };

  const handleOpenRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canOpenRoom) return;
    router.push(`/control/${cleanRoom}`);
  };

  const copyOverlayLink = async () => {
    if (!canCopyLink) return;
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/overlay/${cleanRoom}`;
      await navigator.clipboard.writeText(url);
      setCopiedOverlay(true);
      setTimeout(() => setCopiedOverlay(false), 2000);
    }
  };

  const marqueeIcons = [Monitor, Layers, Globe, Type, PenTool, Volume2];
  const marqueeItems = t.home.marquee.map((label, idx) => ({
    icon: marqueeIcons[idx] || Monitor,
    label,
  }));

  const statNumbers = [1080, 5, 100, 1];
  const statColors = [
    "var(--accent-bright)",
    "var(--text-primary)",
    "var(--text-primary)",
    "var(--success)",
  ];

  return (
    <div
      ref={rootRef}
      className="min-h-screen flex flex-col justify-between relative overflow-x-hidden"
      style={{ backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      {/* Fixed Navigation (transparent -> blur on scroll) */}
      <nav className={`lux-nav ${isScrolled ? "scrolled" : ""}`}>
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between relative">
          <Link href="/" className="flex items-center space-x-3 group">
            <div
              className="w-10 h-10 p-1 rounded-[10px] overflow-hidden flex items-center justify-center transition-transform group-hover:scale-105"
              style={{
                background: "#161412",
                border: "1px solid var(--border-accent)",
                boxShadow: "0 0 18px rgba(212, 160, 60, 0.20)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="SnapScene"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex items-baseline space-x-2">
              <span
                className="font-bold text-base tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                SnapScene
              </span>
              <span
                className="text-[11px] uppercase tracking-widest hidden sm:inline"
                style={{ fontFamily: "var(--font-mono)", color: "var(--accent)" }}
              >
                for Stream
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center space-x-7 text-sm md:absolute md:left-1/2 md:-translate-x-1/2">
            <a
              href="#capacidades"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              {t.home.nav.capabilities}
            </a>
            <a
              href="#flujo"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              {t.home.nav.workflow}
            </a>
            <a
              href="#faq"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              {t.home.nav.faq}
            </a>
          </div>

          <div className="flex items-center space-x-2.5">
            <Link href="/control/demo" className="btn btn-primary btn-sm">
              <span>{t.home.nav.liveDemo}</span>
              <ArrowRight className="w-3.5 h-3.5" style={{ color: "var(--accent-bright)" }} />
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-5 sm:px-8 overflow-hidden">
        <div className="hero-orb" />

        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <h1 className="display-headline max-w-4xl mx-auto mb-6 reveal visible">
            <span className="hl-muted">{t.home.hero.line1}</span>
            <br />
            <span className="hl-muted">{t.home.hero.line2Prefix} </span>
            <span
              className="hl-bright hl-highlight inline-block"
              style={{
                opacity: wordAnimPhase === "in" ? 1 : 0,
                transform: wordAnimPhase === "in" ? "translateY(0)" : "translateY(-8px)",
                transition: "opacity 280ms ease, transform 280ms ease",
              }}
            >
              {t.home.hero.cyclingWords[wordIdx % t.home.hero.cyclingWords.length]}
            </span>
          </h1>

          <p
            className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-10 reveal visible"
            style={{ color: "var(--text-body)" }}
          >
            {t.home.hero.subtitle}
          </p>

          {/* Primary Interactive Room Launcher Card */}
          <div
            id="sala"
            className="max-w-xl mx-auto lux-card featured p-6 sm:p-7 text-left reveal visible scroll-mt-24"
          >
            <form onSubmit={handleOpenRoom}>
              <label
                htmlFor="room-name-input"
                className="block text-sm font-medium mb-3"
                style={{ color: "var(--text-primary)" }}
              >
                {t.home.launcher.label}
              </label>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mb-2.5">
                <div className="relative flex-1">
                  <input
                    id="room-name-input"
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    placeholder={t.home.launcher.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-[10px] px-4 py-3 text-sm focus:outline-none transition-all"
                    style={{
                      fontFamily: "var(--font-mono)",
                      backgroundColor: "var(--bg-base)",
                      border: `1px solid ${
                        isVerifiedMatch && roomStatus === "available"
                          ? "rgba(61, 158, 92, 0.55)"
                          : roomStatus === "taken" || roomStatus === "error"
                          ? "rgba(200, 56, 90, 0.55)"
                          : roomStatus === "reserved"
                          ? "var(--border-accent)"
                          : "var(--border-medium)"
                      }`,
                      color: "var(--text-primary)",
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={generateRandomRoom}
                  className="btn btn-secondary btn-sm justify-center"
                  title={t.home.launcher.randomTitle}
                >
                  <Shuffle className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                  <span>{t.home.launcher.randomButton}</span>
                </button>
              </div>

              {roomStatus !== "idle" && (
                <div className="flex items-start gap-2 text-xs mb-4 min-h-[18px]">
                  {roomStatus === "checking" && (
                    <>
                      <Loader2
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 animate-spin"
                        style={{ color: "var(--text-muted)" }}
                      />
                      <span style={{ color: "var(--text-muted)" }}>
                        {t.home.launcher.checking}
                      </span>
                    </>
                  )}
                  {roomStatus === "available" && isVerifiedMatch && (
                    <>
                      <CheckCircle2
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                        style={{ color: "var(--success)" }}
                      />
                      <span style={{ color: "var(--success)" }}>
                        {t.home.launcher.available}
                      </span>
                    </>
                  )}
                  {roomStatus === "taken" && isVerifiedMatch && (
                    <>
                      <AlertCircle
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                        style={{ color: "var(--danger)" }}
                      />
                      <span style={{ color: "var(--danger)" }}>
                        {t.home.launcher.taken}
                      </span>
                    </>
                  )}
                  {roomStatus === "reserved" && (
                    <>
                      <AlertCircle
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                        style={{ color: "var(--accent-bright)" }}
                      />
                      <span style={{ color: "var(--accent-bright)" }}>
                        {t.home.launcher.reserved}
                      </span>
                    </>
                  )}
                  {roomStatus === "invalid" && (
                    <>
                      <AlertCircle
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                        style={{ color: "var(--text-muted)" }}
                      />
                      <span style={{ color: "var(--text-muted)" }}>
                        {t.home.launcher.invalid}
                      </span>
                    </>
                  )}
                  {roomStatus === "error" && (
                    <>
                      <AlertCircle
                        className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                        style={{ color: "var(--danger)" }}
                      />
                      <span style={{ color: "var(--danger)" }}>
                        {t.home.launcher.error}
                        <button
                          type="button"
                          onClick={() => setCheckTrigger((n) => n + 1)}
                          className="underline ml-1 hover:opacity-80"
                        >
                          {t.home.launcher.retry}
                        </button>
                      </span>
                    </>
                  )}
                </div>
              )}

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                  roomStatus === "idle" ? "mt-4" : ""
                }`}
              >
                <button
                  type="submit"
                  disabled={!canOpenRoom}
                  className="btn btn-primary w-full disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span>
                    {roomStatus === "checking"
                      ? t.home.launcher.btnChecking
                      : roomStatus === "available" && isVerifiedMatch
                      ? t.home.launcher.btnCreateOpen
                      : roomStatus === "taken" && isVerifiedMatch
                      ? t.home.launcher.btnEnterExisting
                      : t.home.launcher.btnOpenPanel}
                  </span>
                  <ArrowRight
                    className="w-4 h-4"
                    style={{ color: "var(--accent-bright)" }}
                  />
                </button>

                <button
                  type="button"
                  onClick={copyOverlayLink}
                  disabled={!canCopyLink}
                  className="btn btn-secondary w-full disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {copiedOverlay ? (
                    <>
                      <Check className="w-4 h-4" style={{ color: "var(--success)" }} />
                      <span style={{ color: "var(--success)" }}>
                        {t.home.launcher.btnCopiedObs}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" style={{ color: "var(--text-body)" }} />
                      <span>{t.home.launcher.btnCopyObs}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Infinite Capability Marquee */}
      <div
        className="py-6 relative z-10"
        style={{
          borderTop: "1px solid var(--border-subtle)",
          borderBottom: "1px solid var(--border-subtle)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="marquee">
          <div className="marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} className="marquee-group">
                {marqueeItems.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={`${dup}-${i}`}
                      className="flex items-center space-x-2.5 select-none"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Icon className="w-4 h-4" style={{ color: "var(--accent)" }} />
                      <span
                        className="text-xs tracking-widest uppercase font-medium"
                        style={{ fontFamily: "var(--font-mono)" }}
                      >
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Feature Cards */}
      <section
        id="capacidades"
        className="py-24 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10"
      >
        <div className="mb-12 reveal">
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">{t.home.capabilities.titleMuted} </span>
            <span className="hl-bright">{t.home.capabilities.titleBright}</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Canvas 1920x1080 */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "var(--illustration-bg)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <svg viewBox="0 0 280 160" className="w-full h-full">
                <defs>
                  <linearGradient id="goldGlow1" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--accent-bright)" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.10" />
                  </linearGradient>
                </defs>
                <rect
                  x="20"
                  y="16"
                  width="240"
                  height="128"
                  rx="8"
                  style={{ fill: "var(--bg-card)", stroke: "var(--border-medium)" }}
                  strokeWidth="1"
                />
                <line
                  x1="140"
                  y1="16"
                  x2="140"
                  y2="144"
                  style={{ stroke: "var(--accent)" }}
                  strokeOpacity="0.22"
                  strokeDasharray="3 3"
                />
                <line
                  x1="20"
                  y1="80"
                  x2="260"
                  y2="80"
                  style={{ stroke: "var(--accent)" }}
                  strokeOpacity="0.22"
                  strokeDasharray="3 3"
                />
                <rect
                  x="55"
                  y="36"
                  width="110"
                  height="64"
                  rx="6"
                  fill="url(#goldGlow1)"
                  style={{ stroke: "var(--accent)" }}
                  strokeWidth="1.5"
                />
                <circle
                  cx="55"
                  cy="36"
                  r="3.5"
                  style={{ fill: "var(--bg-card)", stroke: "var(--accent)" }}
                  strokeWidth="1.5"
                />
                <circle
                  cx="165"
                  cy="36"
                  r="3.5"
                  style={{ fill: "var(--bg-card)", stroke: "var(--accent)" }}
                  strokeWidth="1.5"
                />
                <circle
                  cx="55"
                  cy="100"
                  r="3.5"
                  style={{ fill: "var(--bg-card)", stroke: "var(--accent)" }}
                  strokeWidth="1.5"
                />
                <circle
                  cx="165"
                  cy="100"
                  r="3.5"
                  style={{ fill: "var(--bg-card)", stroke: "var(--accent)" }}
                  strokeWidth="1.5"
                />
                <rect
                  x="150"
                  y="88"
                  width="88"
                  height="36"
                  rx="6"
                  style={{ fill: "var(--bg-surface)", stroke: "var(--border-medium)" }}
                />
                <text
                  x="194"
                  y="110"
                  textAnchor="middle"
                  style={{ fill: "var(--text-primary)" }}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  1920×1080
                </text>
              </svg>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                {t.home.capabilities.cards[0].title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                {t.home.capabilities.cards[0].desc}
              </p>
            </div>
          </div>

          {/* Card 2: Source Capture */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "var(--illustration-bg)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <svg viewBox="0 0 280 160" className="w-full h-full">
                <rect
                  x="26"
                  y="20"
                  width="228"
                  height="120"
                  rx="10"
                  style={{ fill: "var(--bg-card)", stroke: "var(--border-medium)" }}
                />
                <rect
                  x="38"
                  y="32"
                  width="142"
                  height="12"
                  rx="6"
                  style={{ fill: "var(--accent)" }}
                  fillOpacity="0.22"
                />
                <circle cx="222" cy="38" r="4" style={{ fill: "var(--success)" }} />
                <rect
                  x="38"
                  y="56"
                  width="204"
                  height="22"
                  rx="5"
                  style={{ fill: "var(--bg-surface)", stroke: "var(--border-subtle)" }}
                />
                <rect x="46" y="64" width="60" height="6" rx="3" style={{ fill: "var(--accent)" }} />
                <rect
                  x="114"
                  y="64"
                  width="104"
                  height="6"
                  rx="3"
                  style={{ fill: "var(--text-muted)" }}
                  fillOpacity="0.5"
                />
                <rect
                  x="38"
                  y="84"
                  width="204"
                  height="22"
                  rx="5"
                  style={{ fill: "var(--bg-surface)", stroke: "var(--border-subtle)" }}
                />
                <rect
                  x="46"
                  y="92"
                  width="44"
                  height="6"
                  rx="3"
                  style={{ fill: "var(--accent-bright)" }}
                />
                <rect
                  x="98"
                  y="92"
                  width="128"
                  height="6"
                  rx="3"
                  style={{ fill: "var(--text-muted)" }}
                  fillOpacity="0.5"
                />
                <rect
                  x="38"
                  y="112"
                  width="154"
                  height="18"
                  rx="5"
                  style={{ fill: "var(--accent)", stroke: "var(--accent)" }}
                  fillOpacity="0.14"
                  strokeOpacity="0.45"
                />
              </svg>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                {t.home.capabilities.cards[1].title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                {t.home.capabilities.cards[1].desc}
              </p>
            </div>
          </div>

          {/* Card 3: Soundboard & Live Drawing */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "var(--illustration-bg)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <svg viewBox="0 0 280 160" className="w-full h-full">
                <path
                  d="M 32 98 Q 74 36, 118 82 T 212 52 T 250 74"
                  fill="none"
                  style={{ stroke: "var(--accent)" }}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {[42, 62, 82, 102, 122, 142, 162, 182, 202, 222].map((x, idx) => {
                  const heights = [22, 38, 54, 30, 62, 44, 28, 48, 34, 20];
                  const h = heights[idx];
                  return (
                    <rect
                      key={x}
                      x={x}
                      y={128 - h / 2}
                      width="8"
                      height={h}
                      rx="4"
                      style={{
                        fill: idx % 2 === 0 ? "var(--accent)" : "var(--text-muted)",
                      }}
                      fillOpacity={idx % 2 === 0 ? 0.55 : 0.30}
                    />
                  );
                })}
              </svg>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                {t.home.capabilities.cards[2].title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                {t.home.capabilities.cards[2].desc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Split Section */}
      <section className="py-20 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="lux-card p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center reveal">
          <div className="lg:col-span-6 space-y-4">
            <h2
              className="font-bold tracking-tight"
              style={{ fontSize: "var(--text-h2)", lineHeight: "1.1" }}
            >
              <span className="hl-muted">{t.home.stats.titleMuted}</span>{" "}
              <span className="hl-bright">{t.home.stats.titleBright}</span>
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--text-body)" }}>
              {t.home.stats.desc}
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            {t.home.stats.items.map((item, idx) => (
              <div key={idx} className="lux-subcard p-5">
                <div
                  className="text-3xl font-bold tracking-tight"
                  style={{ fontFamily: "var(--font-mono)", color: statColors[idx] }}
                >
                  <span data-countup={statNumbers[idx]}>{statNumbers[idx]}</span>
                  <span>{item.suffix}</span>
                </div>
                <div className="text-xs mt-1.5" style={{ color: "var(--text-body)" }}>
                  {item.desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow 2x2 Grid */}
      <section id="flujo" className="py-20 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="mb-12 reveal">
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">{t.home.workflow.titleMuted} </span>
            <span className="hl-bright">{t.home.workflow.titleBright}</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {t.home.workflow.cards.map((card, idx) => (
            <div key={idx} className="lux-card p-6 sm:p-7 reveal">
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                {card.title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                {card.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 px-5 sm:px-8 max-w-4xl mx-auto w-full relative z-10">
        <div className="mb-10 reveal text-center">
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">{t.home.faq.titleMuted} </span>
            <span className="hl-bright">{t.home.faq.titleBright}</span>
          </h2>
        </div>

        <div className="space-y-3 reveal">
          {t.home.faq.items.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="lux-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left"
                >
                  <span
                    className="text-sm sm:text-base font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    style={{ color: "var(--accent)" }}
                  />
                </button>
                {isOpen && (
                  <div
                    className="px-6 pb-5 text-sm leading-relaxed"
                    style={{ color: "var(--text-body)" }}
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-20 px-5 sm:px-8 max-w-5xl mx-auto w-full relative z-10">
        <div className="lux-card featured p-8 sm:p-12 text-center reveal">
          <h2
            className="font-bold tracking-tight mb-4"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">{t.home.cta.titleMuted} </span>
            <span className="hl-bright">{t.home.cta.titleBright}</span>
          </h2>
          <p
            className="text-sm sm:text-base max-w-xl mx-auto mb-8"
            style={{ color: "var(--text-body)" }}
          >
            {t.home.cta.desc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/control/demo" className="btn btn-primary">
              <span>{t.home.cta.tryDemo}</span>
              <ArrowRight className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
            </Link>
            {canOpenRoom ? (
              <Link href={`/control/${cleanRoom}`} className="btn btn-secondary">
                <span>{t.home.cta.goToRoom(cleanRoom)}</span>
              </Link>
            ) : (
              <a href="#sala" className="btn btn-secondary">
                <span>{t.home.cta.createRoom}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Minimal Bottom Language Selector */}
      <footer
        className="w-full py-7 px-5 sm:px-8 relative z-10"
        style={{
          borderTop: "1px solid var(--border-subtle)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <div
            className="flex items-center space-x-2 text-xs font-medium"
            style={{ color: "var(--text-body)" }}
          >
            <Globe className="w-4 h-4" style={{ color: "var(--accent)" }} />
            <span>{t.common.languageLabel}:</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {LOCALE_OPTIONS.map((opt) => {
              const isActive = locale === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLocale(opt.code)}
                  aria-pressed={isActive}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer"
                  style={
                    isActive
                      ? {
                          backgroundColor: "var(--accent-subtle)",
                          border: "1px solid var(--border-accent)",
                          color: "var(--accent-bright)",
                        }
                      : {
                          backgroundColor: "var(--bg-card)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-body)",
                        }
                  }
                >
                  {opt.nativeName}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
