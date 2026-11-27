-- ==============================================================================
-- SnapScene for Stream - Supabase Database & Storage Setup Script
-- ==============================================================================
-- Este script configura la base de datos de Supabase, las tablas de estado de salas,
-- la publicación en tiempo real (Realtime) y las políticas de Storage para overlays en OBS.
-- ==============================================================================

-- 1. EXTENSIONES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA DE SALAS (ROOMS)
-- Permite registrar cada canal/sala con contraseña opcional específica y metadatos
CREATE TABLE IF NOT EXISTS public.rooms (
    id TEXT PRIMARY KEY,                       -- Slug de la sala (ej: "mi-canal", "alex-stream")
    title TEXT,                                -- Nombre visible opcional
    password_hash TEXT,                        -- Hash o contraseña específica (opcional, si no usa la global)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TABLA DE ESTADO DEL OVERLAY (OVERLAY_STATES)
-- Guarda y sincroniza en tiempo real el elemento activo (imagen/gif/audio) para cada sala
CREATE TABLE IF NOT EXISTS public.overlay_states (
    room_id TEXT PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
    
    -- Control de Imagen / GIF
    image_url TEXT,                            -- URL de la imagen o GIF activo
    is_visible BOOLEAN DEFAULT FALSE,          -- Si la imagen está visible en el overlay
    opacity NUMERIC(3, 2) DEFAULT 1.00,        -- Opacidad: 0.00 a 1.00 (0% a 100%)
    scale NUMERIC(4, 2) DEFAULT 1.00,          -- Escala: 0.10 a 3.00 (10% a 300%)
    pos_x NUMERIC(5, 2) DEFAULT 50.00,         -- Posición X (porcentaje 0% a 100%, 50% = centro)
    pos_y NUMERIC(5, 2) DEFAULT 50.00,         -- Posición Y (porcentaje 0% a 100%, 50% = centro)
    auto_hide_seconds INTEGER DEFAULT 0,       -- Segundos para auto-ocultarse (0 = manual/infinito)
    last_shown_at TIMESTAMPTZ,                 -- Marca de tiempo cuando se hizo visible
    
    -- Control de Audio
    audio_url TEXT,                            -- URL del archivo de audio (MP3, WAV, OGG)
    audio_status TEXT DEFAULT 'stopped',       -- 'playing' | 'paused' | 'stopped'
    audio_volume NUMERIC(3, 2) DEFAULT 0.80,   -- Volumen: 0.00 a 1.00 (0% a 100%)
    audio_loop BOOLEAN DEFAULT FALSE,          -- Si se reproduce en bucle infinito
    audio_play_id BIGINT DEFAULT 0,            -- ID incremental o timestamp para re-disparar sonidos idénticos
    
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABLA DE BIBLIOTECA DE MEDIOS (MEDIA_LIBRARY) - Opcional pero recomendada para presets
CREATE TABLE IF NOT EXISTS public.media_library (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'audio')),
    size_bytes BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TRIGGER AUTOMÁTICO PARA ACTUALIZAR updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_rooms_updated_at ON public.rooms;
CREATE TRIGGER set_rooms_updated_at
    BEFORE UPDATE ON public.rooms
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_overlay_states_updated_at ON public.overlay_states;
CREATE TRIGGER set_overlay_states_updated_at
    BEFORE UPDATE ON public.overlay_states
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 6. HABILITAR ROW LEVEL SECURITY (RLS)
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.overlay_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;

-- Políticas de lectura:
-- /overlay/[room] necesita leer públicamente el estado del overlay para OBS
CREATE POLICY "Permitir lectura publica de rooms"
    ON public.rooms FOR SELECT
    USING (true);

CREATE POLICY "Permitir lectura publica de overlay_states"
    ON public.overlay_states FOR SELECT
    USING (true);

CREATE POLICY "Permitir lectura publica de media_library"
    ON public.media_library FOR SELECT
    USING (true);

-- Políticas de inserción y modificación:
-- Permitidas para clientes autorizados o a través de anon / service_role
CREATE POLICY "Permitir insercion/actualizacion en rooms"
    ON public.rooms FOR ALL
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Permitir insercion/actualizacion en overlay_states"
    ON public.overlay_states FOR ALL
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Permitir insercion/actualizacion en media_library"
    ON public.media_library FOR ALL
    USING (true)
    WITH CHECK (true);

-- 7. HABILITAR REALTIME EN LAS TABLAS PRINCIPALES
-- Para que los navegadores de OBS y los paneles de control reciban eventos instantáneos
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'overlay_states'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.overlay_states;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'media_library'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.media_library;
    END IF;
END $$;

-- 8. CONFIGURACIÓN DEL BUCKET DE SUPABASE STORAGE: 'overlay-media'
-- Crea el bucket para subida directa de archivos (PNG, JPG, WEBP, GIF, MP3, WAV, OGG)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'overlay-media',
    'overlay-media',
    true,
    52428800, -- 50 MB límite por archivo
    ARRAY[
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
        'audio/mpeg',
        'audio/mp3',
        'audio/wav',
        'audio/ogg',
        'audio/webm'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800;

-- Políticas para Supabase Storage en el bucket 'overlay-media':
-- Permitir acceso público de lectura (necesario para que OBS y el panel carguen las imágenes/audios)
DROP POLICY IF EXISTS "Acceso publico de lectura en overlay-media" ON storage.objects;
CREATE POLICY "Acceso publico de lectura en overlay-media"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'overlay-media');

-- Permitir subida y modificación de archivos multimedia
DROP POLICY IF EXISTS "Permitir subida en overlay-media" ON storage.objects;
CREATE POLICY "Permitir subida en overlay-media"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'overlay-media');

DROP POLICY IF EXISTS "Permitir actualizacion en overlay-media" ON storage.objects;
CREATE POLICY "Permitir actualizacion en overlay-media"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'overlay-media');

DROP POLICY IF EXISTS "Permitir eliminacion en overlay-media" ON storage.objects;
CREATE POLICY "Permitir eliminacion en overlay-media"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'overlay-media');

-- ==============================================================================
-- ¡Listo! Copia y pega este script en el SQL Editor de tu proyecto en Supabase.
-- ==============================================================================
