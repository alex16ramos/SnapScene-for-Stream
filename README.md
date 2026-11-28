# SnapScene for Stream 🎬⚡

**SnapScene for Stream** es una plataforma web completa de overlays y multimedia remotos en tiempo real para streamers en **OBS Studio** (similar a ExoLive). Permite a moderadores y creadores proyectar imágenes, GIFs animados, memes y reproducir efectos de sonido sincronizados al instante directamente en la pantalla del directo con fondo 100% transparente.

Construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase Realtime + Storage** y lista para despliegue en **Vercel**.

---

## 🌟 Características Principales

- 📺 **Overlay 100% Transparente (`/overlay/[room]`):**
  - Diseñado específicamente como Fuente de Navegador (Browser Source) para OBS Studio (1920x1080).
  - Fondo limpio sin scrollbars, sin márgenes ni mensajes visibles de error.
  - Sincronización instantánea mediante WebSockets con Supabase Realtime.

- 🎛️ **Panel de Control en Vivo (`/control/[room]`):**
  - **Lienzo 16:9 Interactivo:** Simula el lienzo de OBS permitiendo arrastrar y posicionar visualmente los elementos o usar botones de alineación rápida (Centro, Arriba, Abajo, etc.).
  - **Subida Drag & Drop y URLs:** Carga directa de imágenes (PNG, JPG, WEBP) y GIFs animados hacia Supabase Storage o enlaces directos externos.
  - **Transformaciones en Tiempo Real:** Sliders milimétricos para Opacidad (0% a 100%), Escala (0.1x a 3.0x), Posición X (0% a 100%) y Posición Y (0% a 100%).
  - **Temporizador de Auto-Ocultado:** Opciones para mostrar por 5s, 10s, 15s, 30s, 60s o dejar fijo hasta ocultar manualmente.
  - **Efectos de Sonido & Música:** Subida de archivos de audio (MP3, WAV, OGG), control de Play, Pause, Stop, Bucle (Loop) y deslizador de volumen (0% a 100%) ejecutado dentro de la fuente OBS.
  - **Soundboard & Presets Rápidos:** Galería de memes y efectos de sonido precargados listos para probar al instante.
  - 🚨 **Botón de Pánico ("Limpiar Todo"):** Oculta al instante todas las imágenes activas y detiene todos los audios en reproducción ante cualquier imprevisto.

- 🔐 **Seguridad por Sala y Contraseña:**
  - Panel protegido por contraseña configurada por variable de entorno o por sala.
  - Validación en el backend con tokens seguros firmados con JWT (HttpOnly cookies + Bearer auth).
