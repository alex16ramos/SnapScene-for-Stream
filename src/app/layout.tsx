import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SnapScene for Stream | Control de Overlays en Vivo para OBS",
  description:
    "Controla imágenes, textos, dibujos, capturas de fuente y alertas de sonido en tiempo real sobre tu transmisión de OBS desde un único enlace.",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "SnapScene for Stream | Control de Overlays en Vivo para OBS",
    description:
      "Controla imágenes, textos, dibujos, capturas de fuente y alertas de sonido en tiempo real sobre tu transmisión de OBS desde un único enlace.",
    type: "website",
    locale: "es_ES",
    siteName: "SnapScene for Stream",
  },
  twitter: {
    card: "summary",
    title: "SnapScene for Stream | Control de Overlays en Vivo para OBS",
    description:
      "Controla imágenes, textos, dibujos, capturas de fuente y alertas de sonido en tiempo real sobre tu transmisión de OBS desde un único enlace.",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('snapscene_theme');if(t==='light'){document.documentElement.classList.remove('dark');document.documentElement.classList.add('light');document.documentElement.style.colorScheme='light';}var l=localStorage.getItem('snapscene_lang');if(l==='es'||l==='en'||l==='pt'||l==='de'||l==='fr'){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className={`${inter.className} min-h-screen antialiased`}
        style={{
          backgroundColor: "var(--bg-base)",
          color: "var(--text-primary)",
        }}
      >
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
