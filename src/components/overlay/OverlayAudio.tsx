"useclient";

import React, { useEffect, useRef } from "react";
import { AudioStatus } from "@/types";

interface OverlayAudioProps {
  audioUrl: string | null;
  status: AudioStatus;
  volume: number;
  loop: boolean;
  playId: number;
}

export function OverlayAudio({
  audioUrl,
  status,
  volume,
  loop,
  playId,
}: OverlayAudioProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastPlayIdRef = useRef<number>(playId);

  // Update volume & loop property
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume));
      audioRef.current.loop = loop;
    }
  }, [volume, loop]);

  // Handle Playback State & Trigger IDs
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;

    if (status === "playing") {
      // If playId changed, restart from the beginning (useful for repeated sound effects/memes)
      if (playId !== lastPlayIdRef.current) {
        audio.currentTime = 0;
        lastPlayIdRef.current = playId;
      }
      
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Silent catch for browser autoplay restrictions if user hasn't interacted
          // In OBS Browser Source, autoplay is enabled by default.
        });
      }
    } else if (status === "paused") {
      audio.pause();
    } else if (status === "stopped") {
      audio.pause();
      audio.currentTime = 0;
    }
  }, [audioUrl, status, playId]);

  if (!audioUrl) return null;

  return (
    <audio
      ref={audioRef}
      src={audioUrl}
      preload="auto"
      style={{ display: "none" }}
    />
  );
}
