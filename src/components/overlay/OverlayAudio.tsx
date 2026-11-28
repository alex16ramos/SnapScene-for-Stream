"use client";

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from "react";
import { AudioStatus, SoundTrigger } from "@/types";

interface OverlayAudioProps {
  audioUrl: string | null;
  status: AudioStatus;
  volume: number;
  loop: boolean;
  playId: number;
}

export interface OverlayAudioHandle {
  triggerSound: (sound: SoundTrigger) => void;
  stopAll: () => void;
}

export const OverlayAudio = forwardRef<OverlayAudioHandle, OverlayAudioProps>(
  function OverlayAudio(
    { audioUrl, status, volume, loop, playId },
    ref
  ) {
    const backgroundAudioRef = useRef<HTMLAudioElement | null>(null);
    const lastPlayIdRef = useRef<number>(playId);
    // Active polyphonic audio pool
    const activeAudiosRef = useRef<Set<HTMLAudioElement>>(new Set());

    // Stop all active sounds and background track
    const stopAllSounds = () => {
      // Stop all active polyphonic sound effects
      activeAudiosRef.current.forEach((audio) => {
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.src = "";
        } catch {
          // Ignore
        }
      });
      activeAudiosRef.current.clear();

      // Stop background audio
      if (backgroundAudioRef.current) {
        backgroundAudioRef.current.pause();
        backgroundAudioRef.current.currentTime = 0;
      }
    };

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
      triggerSound: (trigger: SoundTrigger) => {
        try {
          const sound = new Audio(trigger.url);
          // Calculate final volume (individual sound volume * master volume)
          const targetVol = trigger.volume !== undefined ? trigger.volume : volume;
          sound.volume = Math.max(0, Math.min(1, targetVol));
          
          activeAudiosRef.current.add(sound);

          sound.onended = () => {
            activeAudiosRef.current.delete(sound);
          };

          sound.onerror = () => {
            activeAudiosRef.current.delete(sound);
          };

          const promise = sound.play();
          if (promise !== undefined) {
            promise.catch(() => {
              activeAudiosRef.current.delete(sound);
            });
          }
        } catch {
          // Safe catch
        }
      },
      stopAll: stopAllSounds,
    }));

    // Update master volume & loop on primary background track
    useEffect(() => {
      if (backgroundAudioRef.current) {
        backgroundAudioRef.current.volume = Math.max(0, Math.min(1, volume));
        backgroundAudioRef.current.loop = loop;
      }
      // Also update currently playing sounds volume proportionally
      activeAudiosRef.current.forEach((audio) => {
        audio.volume = Math.max(0, Math.min(1, volume));
      });
    }, [volume, loop]);

    // Handle primary track playback & PlayId triggers
    useEffect(() => {
      const audio = backgroundAudioRef.current;
      if (!audio || !audioUrl) return;

      if (status === "playing") {
        if (playId !== lastPlayIdRef.current) {
          audio.currentTime = 0;
          lastPlayIdRef.current = playId;
        }

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay catch
          });
        }
      } else if (status === "paused") {
        audio.pause();
      } else if (status === "stopped") {
        audio.pause();
        audio.currentTime = 0;
      }
    }, [audioUrl, status, playId]);

    // Cleanup on unmount
    useEffect(() => {
      return () => {
        stopAllSounds();
      };
    }, []);

    return (
      <audio
        ref={backgroundAudioRef}
        src={audioUrl || undefined}
        preload="auto"
        style={{ display: "none" }}
      />
    );
  }
);
