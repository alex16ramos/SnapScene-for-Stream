"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Radio,
  ArrowRight,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  ChevronDown,
  Shuffle,
  Sparkles,
  Layers,
  Globe,
  Volume2,
  PenTool,
  Type,
  Monitor,
} from "lucide-react";
import { sanitizeRoomName } from "@/lib/utils";

const CYCLING_WORDS = ["al instante.", "sin cortes.", "a tu ritmo."];

const FAQ_ITEMS = [
  {
    q: "¿Cómo conecto SnapScene con OBS Studio?",
    a: "Solo creas una sala, copias el enlace de overlay y lo añades en OBS como una única Fuente de Navegador a 1920×1080. Desde ese momento controlas todo desde la web sin volver a tocar las escenas de OBS.",
  },
  {
    q: "¿Mis moderadores pueden gestionar la pantalla a distancia?",
    a: "Sí. Al compartir el enlace de control y la contraseña de la sala, tu equipo de moderación puede mover imágenes, escribir textos, dibujar o activar sonidos en tiempo real desde cualquier lugar.",
  },
  {
    q: "¿Qué puedo añadir en Captura de Fuente?",
    a: "Cualquier fuente web externa mediante URL: chats en vivo, alertas, contadores, metas o relojes. Puedes ubicarla libremente en el lienzo, cambiar su tamaño y alternar su visibilidad con un clic.",
  },
  {
    q: "¿El fondo es completamente transparente en la transmisión?",
    a: "Sí. El enlace para OBS se renderiza sobre un lienzo limpio de 1920×1080 con transparencia real, sin barras de desplazamiento ni elementos de interfaz visibles.",
  },
];

export default function HomePage() {
  const [roomInput, setRoomInput] = useState("mi-canal");
  const [copiedOverlay, setCopiedOverlay] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [wordAnimPhase, setWordAnimPhase] = useState<"in" | "out">("in");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const cleanRoom = sanitizeRoomName(roomInput) || "mi-canal";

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
        setWordIdx((prev) => (prev + 1) % CYCLING_WORDS.length);
        setWordAnimPhase("in");
      }, 300);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  // Scroll reveal + countup animations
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
          const suffix = el.dataset.suffix || "";
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min((now - start) / 1600, 1);
            const ease = 1 - Math.pow(1 - p, 3);
            el.textContent = `${Math.floor(ease * target)}${suffix}`;
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = `${target}${suffix}`;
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

  const copyOverlayLink = async () => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/overlay/${cleanRoom}`;
      await navigator.clipboard.writeText(url);
      setCopiedOverlay(true);
      setTimeout(() => setCopiedOverlay(false), 2000);
    }
  };

  const marqueeItems = [
    { icon: Monitor, label: "OBS BROWSER 1920×1080" },
    { icon: Layers, label: "CAPAS TRANSPARENTES" },
    { icon: Globe, label: "CAPTURA DE FUENTE" },
    { icon: Type, label: "TEXTOS EN VIVO" },
    { icon: PenTool, label: "PIZARRA SOBRE DIRECTO" },
    { icon: Volume2, label: "BOTONERA MULTISONIDO" },
  ];

  return (
    <div
      ref={rootRef}
      className="min-h-screen flex flex-col justify-between relative overflow-x-hidden"
      style={{ backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      {/* Rule 10: Fixed Navigation (transparent -> blur on scroll) */}
      <nav className={`lux-nav ${isScrolled ? "scrolled" : ""}`}>
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <div
              className="w-9 h-9 rounded-[10px] flex items-center justify-center transition-transform group-hover:scale-105"
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border-accent)",
                boxShadow: "0 0 18px rgba(212, 160, 60, 0.20)",
              }}
            >
              <Radio className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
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

          <div className="hidden md:flex items-center space-x-7 text-sm">
            <a
              href="#capacidades"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              Capacidades
            </a>
            <a
              href="#flujo"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              Flujo
            </a>
            <a
              href="#faq"
              className="transition-colors"
              style={{ color: "var(--text-body)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-body)")}
            >
              Preguntas
            </a>
          </div>

          <div className="flex items-center space-x-3">
            <Link href="/control/demo" className="btn btn-primary btn-sm">
              <span>Demo en Vivo</span>
              <ArrowRight className="w-3.5 h-3.5" style={{ color: "var(--accent-bright)" }} />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section (Rule 2, Rule 3, Rule 7) */}
      <section className="relative pt-32 pb-20 px-5 sm:px-8 overflow-hidden">
        {/* Rule 7: Single elliptical bottom-center amber orb */}
        <div className="hero-orb" />

        <div className="relative z-10 max-w-5xl mx-auto text-center">
          {/* Hero Badge Pill */}
          <div className="hero-badge reveal visible">
            <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
            <span>Estudio de Overlays en Tiempo Real para OBS</span>
          </div>

          {/* Rule 2: Color contrast headline (same bold weight, muted vs bright + cycling highlight) */}
          <h1 className="display-headline max-w-4xl mx-auto mb-6 reveal visible">
            <span className="hl-muted">Dirige tu directo</span>
            <br />
            <span className="hl-muted">desde la web </span>
            <span
              className="hl-bright hl-highlight inline-block"
              style={{
                opacity: wordAnimPhase === "in" ? 1 : 0,
                transform: wordAnimPhase === "in" ? "translateY(0)" : "translateY(-8px)",
                transition: "opacity 280ms ease, transform 280ms ease",
              }}
            >
              {CYCLING_WORDS[wordIdx]}
            </span>
          </h1>

          <p
            className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-10 reveal visible"
            style={{ color: "var(--text-body)" }}
          >
            Un solo enlace transparente en OBS para gestionar imágenes, GIFs, cuadros de texto,
            capturas de fuente, pizarra en vivo y alertas de sonido con total precisión.
          </p>

          {/* Primary Interactive Room Launcher Card */}
          <div className="max-w-xl mx-auto lux-card featured p-6 sm:p-7 text-left reveal visible">
            <div className="flex items-center justify-between mb-3">
              <span
                className="text-[11px] uppercase tracking-widest font-semibold"
                style={{ fontFamily: "var(--font-mono)", color: "var(--accent)" }}
              >
                [Sala de Transmisión]
              </span>
              <span className="arch-meta">1920×1080 // ALPHA // CONTROL REMOTO</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mb-4">
              <div className="relative flex-1">
                <span
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs select-none"
                  style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}
                >
                  /control/
                </span>
                <input
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="nombre-de-tu-sala"
                  className="w-full rounded-[10px] pl-24 pr-4 py-3 text-sm focus:outline-none transition-all"
                  style={{
                    fontFamily: "var(--font-mono)",
                    backgroundColor: "var(--bg-base)",
                    border: "1px solid var(--border-medium)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <button
                type="button"
                onClick={generateRandomRoom}
                className="btn btn-secondary btn-sm justify-center"
                title="Generar nombre aleatorio"
              >
                <Shuffle className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
                <span>Aleatorio</span>
              </button>
            </div>

            {/* Action buttons following Rule 3 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link href={`/control/${cleanRoom}`} className="btn btn-primary w-full">
                <span>Abrir Panel de Control</span>
                <ArrowRight className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
              </Link>

              <button
                type="button"
                onClick={copyOverlayLink}
                className="btn btn-secondary w-full"
              >
                {copiedOverlay ? (
                  <>
                    <Check className="w-4 h-4" style={{ color: "var(--success)" }} />
                    <span style={{ color: "var(--success)" }}>Enlace OBS Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" style={{ color: "var(--text-body)" }} />
                    <span>Copiar Link para OBS</span>
                  </>
                )}
              </button>
            </div>

            <div
              className="mt-5 pt-4 flex items-center justify-between text-xs"
              style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--text-body)" }}
            >
              <span className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4" style={{ color: "var(--success)" }} />
                <span>Acceso protegido por contraseña</span>
              </span>
              <Link
                href={`/overlay/${cleanRoom}`}
                target="_blank"
                className="flex items-center space-x-1.5 transition-colors hover:underline"
                style={{ color: "var(--accent-bright)" }}
              >
                <span>Vista previa OBS</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Step 4: Infinite Logo / Capability Marquee */}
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

      {/* Rule 5: Feature Cards (large 220px illustration panel + text below) */}
      <section id="capacidades" className="py-24 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="mb-12 reveal">
          <span className="section-label">[Capacidades]</span>
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">Todo tu escenario, </span>
            <span className="hl-bright">bajo un único control.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Canvas 1920x1080 */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "#0e0c0a",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              {/* Bespoke Dark Luxury Stage Illustration */}
              <svg viewBox="0 0 280 160" className="w-full h-full">
                <defs>
                  <linearGradient id="goldGlow1" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#e8b84e" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#d4a03c" stopOpacity="0.1" />
                  </linearGradient>
                </defs>
                <rect
                  x="20"
                  y="16"
                  width="240"
                  height="128"
                  rx="8"
                  fill="#141210"
                  stroke="rgba(255,248,230,0.12)"
                  strokeWidth="1"
                />
                <line x1="140" y1="16" x2="140" y2="144" stroke="rgba(212,160,60,0.15)" strokeDasharray="3 3" />
                <line x1="20" y1="80" x2="260" y2="80" stroke="rgba(212,160,60,0.15)" strokeDasharray="3 3" />
                <rect
                  x="55"
                  y="36"
                  width="110"
                  height="64"
                  rx="6"
                  fill="url(#goldGlow1)"
                  stroke="#d4a03c"
                  strokeWidth="1.5"
                />
                <circle cx="55" cy="36" r="3.5" fill="#f0ebe0" stroke="#d4a03c" />
                <circle cx="165" cy="36" r="3.5" fill="#f0ebe0" stroke="#d4a03c" />
                <circle cx="55" cy="100" r="3.5" fill="#f0ebe0" stroke="#d4a03c" />
                <circle cx="165" cy="100" r="3.5" fill="#f0ebe0" stroke="#d4a03c" />
                <rect
                  x="150"
                  y="88"
                  width="88"
                  height="36"
                  rx="6"
                  fill="#1c1915"
                  stroke="rgba(255,248,230,0.2)"
                />
                <text
                  x="194"
                  y="110"
                  textAnchor="middle"
                  fill="#f0ebe0"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  1920×1080
                </text>
              </svg>
            </div>
            <div className="p-6">
              <div className="arch-meta mb-2">LIENZO NATIVO // ESCALA 1:1 // TRANSPARENCIA</div>
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                Escenario Libre 16:9
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                Arrastra imágenes, GIFs animados y textos con tiradores de precisión en un lienzo idéntico a tu transmisión en vivo.
              </p>
            </div>
          </div>

          {/* Card 2: Source Capture */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "#0e0c0a",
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
                  fill="#141210"
                  stroke="rgba(255,248,230,0.12)"
                />
                <rect x="38" y="32" width="142" height="12" rx="6" fill="rgba(212,160,60,0.18)" />
                <circle cx="222" cy="38" r="4" fill="#3d9e5c" />
                <rect x="38" y="56" width="204" height="22" rx="5" fill="#1b1814" stroke="rgba(255,248,230,0.08)" />
                <rect x="46" y="64" width="60" height="6" rx="3" fill="#d4a03c" />
                <rect x="114" y="64" width="104" height="6" rx="3" fill="#5a544a" />
                <rect x="38" y="84" width="204" height="22" rx="5" fill="#1b1814" stroke="rgba(255,248,230,0.08)" />
                <rect x="46" y="92" width="44" height="6" rx="3" fill="#e8b84e" />
                <rect x="98" y="92" width="128" height="6" rx="3" fill="#5a544a" />
                <rect x="38" y="112" width="154" height="18" rx="5" fill="rgba(212,160,60,0.12)" stroke="rgba(212,160,60,0.4)" />
              </svg>
            </div>
            <div className="p-6">
              <div className="arch-meta mb-2">URL EXTERNA // POSICIÓN DINÁMICA // SIN ESCENAS</div>
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                Captura de Fuente
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                Integra cualquier enlace externo dentro de tu overlay, reubícalo al pasar de charla a juego y regula tamaño o opacidad al vuelo.
              </p>
            </div>
          </div>

          {/* Card 3: Soundboard & Live Drawing */}
          <div className="lux-card lux-card-interactive overflow-hidden reveal">
            <div
              className="h-52 relative flex items-center justify-center p-6 overflow-hidden"
              style={{
                backgroundColor: "#0e0c0a",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <svg viewBox="0 0 280 160" className="w-full h-full">
                {/* Audio waveform + drawing stroke */}
                <path
                  d="M 32 98 Q 74 36, 118 82 T 212 52 T 250 74"
                  fill="none"
                  stroke="#d4a03c"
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
                      fill={idx % 2 === 0 ? "rgba(212,160,60,0.45)" : "rgba(240,235,224,0.22)"}
                    />
                  );
                })}
              </svg>
            </div>
            <div className="p-6">
              <div className="arch-meta mb-2">AUDIO MULTISONIDO // TRAZO VECTORIAL // 16 COLORES</div>
              <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                Sonidos &amp; Dibujo en Vivo
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
                Dispara efectos de audio desde tu botonera personal o traza y borra anotaciones sobre la pantalla mientras transmites.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Split Section */}
      <section className="py-20 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="lux-card p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center reveal">
          <div className="lg:col-span-6 space-y-4">
            <span className="section-label">[Rendimiento]</span>
            <h2
              className="font-bold tracking-tight"
              style={{ fontSize: "var(--text-h2)", lineHeight: "1.1" }}
            >
              <span className="hl-muted">Pensado para directos reales.</span>{" "}
              <span className="hl-bright">Respuesta inmediata.</span>
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--text-body)" }}>
              Cada elemento se sincroniza al instante entre tu panel de control, tus moderadores y
              la fuente de navegador en OBS sin interrumpir tu partida ni recargar la escena.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="lux-subcard p-5">
              <div
                className="text-3xl font-bold tracking-tight"
                style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}
                data-countup="1920"
                data-suffix="p"
              >
                1920p
              </div>
              <div className="text-xs mt-1.5" style={{ color: "var(--text-body)" }}>
                Resolución nativa horizontal sin escalado borroso
              </div>
            </div>

            <div className="lux-subcard p-5">
              <div
                className="text-3xl font-bold tracking-tight"
                style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}
                data-countup="5"
                data-suffix=" Capas"
              >
                5 Capas
              </div>
              <div className="text-xs mt-1.5" style={{ color: "var(--text-body)" }}>
                Simultáneas por categoría entre textos y fuentes
              </div>
            </div>

            <div className="lux-subcard p-5">
              <div
                className="text-3xl font-bold tracking-tight"
                style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}
                data-countup="16"
                data-suffix=" Tonos"
              >
                16 Tonos
              </div>
              <div className="text-xs mt-1.5" style={{ color: "var(--text-body)" }}>
                Paleta rápida más selector libre para dibujar en vivo
              </div>
            </div>

            <div className="lux-subcard p-5">
              <div
                className="text-3xl font-bold tracking-tight"
                style={{ fontFamily: "var(--font-mono)", color: "var(--success)" }}
                data-countup="1"
                data-suffix=" Link"
              >
                1 Link
              </div>
              <div className="text-xs mt-1.5" style={{ color: "var(--text-body)" }}>
                Única fuente de navegador requerida en OBS Studio
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rule 6: Architecture / Workflow 2x2 Grid with Monospace Metadata */}
      <section id="flujo" className="py-20 px-5 sm:px-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="mb-12 reveal">
          <span className="section-label">[Flujo de Estudio]</span>
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">Preparar, ubicar y </span>
            <span className="hl-bright">salir al aire.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="lux-card p-6 sm:p-7 reveal">
            <div className="arch-meta mb-3">01 // VISIBILIDAD PREVENTIVA // PRE-EDICIÓN</div>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
              Ubica antes de mostrar
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
              Las imágenes, textos y capturas de fuente nuevas comienzan ocultas en tu transmisión.
              Ajústalas sobre el lienzo de vista previa y hazlas visibles recién cuando estén listas.
            </p>
          </div>

          <div className="lux-card p-6 sm:p-7 reveal">
            <div className="arch-meta mb-3">02 // MULTI-MODERACIÓN // SALA PROTEGIDA</div>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
              Colaboración segura con moderadores
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
              Comparte la sala con tu equipo usando una contraseña propia. Visualiza en todo momento
              cuántas personas están operando el panel contigo en tiempo real.
            </p>
          </div>

          <div className="lux-card p-6 sm:p-7 reveal">
            <div className="arch-meta mb-3">03 // PRESETS DE POSICIÓN // TRANSICIÓN FLUIDA</div>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
              Cambia de escena sin cambiar escena
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
              Mueve tus capturas de fuente de un modo charla ampliado a un rincón compacto de juego
              con animaciones suaves desde el navegador.
            </p>
          </div>

          <div className="lux-card p-6 sm:p-7 reveal">
            <div className="arch-meta mb-3">04 // CONTROL DE EMERGENCIA // LIMPIAR TODO</div>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
              Botón de pánico instantáneo
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-body)" }}>
              Silencia todos los efectos de audio y oculta cada elemento visual en el directo con
              una sola pulsación si necesitas limpiar la pantalla al instante.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 px-5 sm:px-8 max-w-4xl mx-auto w-full relative z-10">
        <div className="mb-10 reveal text-center">
          <span className="section-label">[Preguntas Frecuentes]</span>
          <h2
            className="font-bold tracking-tight"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">Respuestas claras </span>
            <span className="hl-bright">antes de empezar.</span>
          </h2>
        </div>

        <div className="space-y-3 reveal">
          {FAQ_ITEMS.map((item, idx) => {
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
          <span className="section-label">[Listo para Transmitir]</span>
          <h2
            className="font-bold tracking-tight mb-4"
            style={{ fontSize: "var(--text-h2)", lineHeight: "1.12" }}
          >
            <span className="hl-muted">Prueba todo el panel </span>
            <span className="hl-bright">sin configurar nada.</span>
          </h2>
          <p className="text-sm sm:text-base max-w-xl mx-auto mb-8" style={{ color: "var(--text-body)" }}>
            Ingresa a la sala de demostración vacía, prueba mover elementos, dibujar y cargar sonidos
            en tiempo real.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/control/demo" className="btn btn-primary">
              <span>Probar Demo en Vivo</span>
              <ArrowRight className="w-4 h-4" style={{ color: "var(--accent-bright)" }} />
            </Link>
            <Link href={`/control/${cleanRoom}`} className="btn btn-secondary">
              <span>Ir a mi sala ({cleanRoom})</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Rule 9: Footer inside rounded elevated panel */}
      <footer className="footer-wrapper relative z-10">
        <div className="footer-panel max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div className="space-y-2">
              <div className="flex items-center space-x-2.5">
                <Radio className="w-4 h-4" style={{ color: "var(--accent)" }} />
                <span className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                  SnapScene for Stream
                </span>
              </div>
              <p className="text-xs max-w-md" style={{ color: "var(--text-body)" }}>
                Overlays en tiempo real, capturas de fuente, textos, dibujo y sonido sincronizados
                para OBS Studio.
              </p>
            </div>

            <div
              className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-full text-xs"
              style={{
                backgroundColor: "rgba(61, 158, 92, 0.08)",
                border: "1px solid rgba(61, 158, 92, 0.25)",
                fontFamily: "var(--font-mono)",
                color: "var(--success)",
              }}
            >
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: "var(--success)" }}
              />
              <span>[TODOS LOS SISTEMAS OPERATIVOS]</span>
            </div>
          </div>

          <div
            className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
            style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
          >
            <span>SNAPSCENE STUDIO // OVERLAYS EN VIVO 1920×1080</span>
            <span>TRANSPARENTE PARA OBS BROWSER SOURCE</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
