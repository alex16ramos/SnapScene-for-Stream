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

---

## 📁 Estructura del Proyecto

```plaintext
SnapScene-for-Stream-1/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   └── route.ts          # Validación de contraseña y emisión de tokens
│   │   │   ├── room/
│   │   │   │   └── [room]/
│   │   │   │       └── route.ts      # Consulta y mutación del estado del overlay
│   │   │   └── upload/
│   │   │       └── route.ts          # Endpoint seguro para subida a Supabase Storage
│   │   ├── control/
│   │   │   └── [room]/
│   │   │       └── page.tsx          # Vista del Panel de Control de la sala
│   │   ├── overlay/
│   │   │   └── [room]/
│   │   │       └── page.tsx          # Vista transparente para OBS Browser Source
│   │   ├── globals.css               # Estilos globales y clases transparentes OBS
│   │   ├── layout.tsx                # Layout principal de Next.js
│   │   └── page.tsx                  # Landing page y selector de salas
│   ├── components/
│   │   ├── control/
│   │   │   ├── AudioControls.tsx     # Controles de audio, soundboard y volumen
│   │   │   ├── ControlPanel.tsx      # Orquestador del panel y suscripción Realtime
│   │   │   ├── ImageControls.tsx     # Drag & Drop, GIFs, sliders y temporizador
│   │   │   ├── LivePreviewCanvas.tsx # Lienzo 16:9 interactivo con arrastre libre
│   │   │   ├── PasswordGate.tsx      # Pantalla de bloqueo con contraseña
│   │   │   └── RoomHeader.tsx        # Encabezado, estado Realtime y Botón de Pánico
│   │   └── overlay/
│   │       ├── OverlayAudio.tsx      # Reproductor de audio embebido para OBS
│   │       └── OverlayCanvas.tsx     # Renderizador 1080p del overlay en tiempo real
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── admin.ts              # Cliente Supabase con Service Role Key
│   │   │   ├── client.ts             # Cliente Supabase para el navegador (SSR)
│   │   │   └── server.ts             # Cliente Supabase para Server Components
│   │   ├── auth.ts                   # Lógica de verificación y tokens JWT
│   │   └── utils.ts                  # Utilidades y estado por defecto
│   └── types/
│       └── index.ts                  # Interfaces TypeScript del sistema
├── supabase/
│   └── schema.sql                    # Script SQL completo (Tablas, Realtime y Storage)
├── .env.example                      # Plantilla de variables de entorno
├── next.config.mjs                   # Configuración de Next.js e imágenes remotas
├── tailwind.config.ts                # Configuración de Tailwind CSS
└── package.json                      # Dependencias del proyecto
```

---

## 🛠️ Configuración Paso a Paso

### 1. Configuración de Supabase

1. Crea una cuenta gratuita en [Supabase](https://supabase.com) y crea un nuevo proyecto.
2. En el menú lateral, dirígete al **SQL Editor**.
3. Abre el archivo [`supabase/schema.sql`](supabase/schema.sql) de este repositorio, cópialo y pégalo en el editor SQL de Supabase.
4. Presiona **Run** para ejecutar el script. Este script creará automáticamente:
   - Tabla `rooms`: Registro de canales y contraseñas.
   - Tabla `overlay_states`: Guarda la imagen activa, posición, escala, opacidad, audio y volumen.
   - Tabla `media_library`: Registro de archivos subidos por sala.
   - Habilitación de **Realtime** en la publicación `supabase_realtime`.
   - Bucket en **Storage**: `overlay-media` con políticas públicas de lectura y subida.
5. Ve a **Project Settings -> API** en Supabase y copia:
   - **Project URL**
   - **anon public key**
   - **service_role key** (clave secreta)

### 2. Variables de Entorno (`.env.local`)

Crea un archivo `.env.local` en la raíz del proyecto (basado en `.env.example`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-aqui
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-aqui

# Contraseña maestra para acceder al panel de control (/control/[room])
CONTROL_PASSWORD=snapscene123

# Secreto para firmar tokens JWT (mínimo 32 caracteres)
AUTH_SECRET=super-secret-jwt-key-change-this-in-production-min-32-chars
```

### 3. Ejecución en Desarrollo

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## 🚀 Despliegue en Vercel

1. Sube este proyecto a tu repositorio de **GitHub**.
2. Ve a [Vercel](https://vercel.com) e importa el repositorio.
3. En la sección **Environment Variables**, añade las 5 variables configuradas anteriormente:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CONTROL_PASSWORD`
   - `AUTH_SECRET`
4. Presiona **Deploy**. Tu aplicación estará disponible en `https://tu-proyecto.vercel.app`.

---

## 🎥 Configuración en OBS Studio

1. Abre **OBS Studio**.
2. En el panel de **Fuentes (Sources)**, haz clic en el botón **`+`** y selecciona **Navegador (Browser Source)**.
3. Asigna un nombre a la fuente (por ejemplo: `SnapScene Overlay`).
4. Configura los siguientes campos:
   - **URL:** `https://tu-proyecto.vercel.app/overlay/nombre-de-tu-canal` *(ej: `/overlay/stream-alex`)*
   - **Ancho (Width):** `1920`
   - **Alto (Height):** `1080`
   - **Controlar audio a través de OBS:** ✅ **Marcar** *(Permite que el audio del overlay aparezca en el mezclador de volumen de OBS)*.
   - **Apagar fuente cuando no sea visible:** Desmarcado recomendado para mantener el WebSocket listo.
5. Haz clic en **Aceptar**.
6. ¡Listo! Cualquier imagen, GIF o sonido que actives desde `https://tu-proyecto.vercel.app/control/nombre-de-tu-canal` aparecerá de forma inmediata en tu transmisión.
