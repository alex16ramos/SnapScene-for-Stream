import React from "react";
import { OverlayCanvas } from "@/components/overlay/OverlayCanvas";
import type { Metadata, Viewport } from "next";

interface OverlayPageProps {
  params: {
    room: string;
  };
}

export const viewport: Viewport = {
  width: 1920,
  height: 1080,
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
};

export async function generateMetadata({
  params,
}: OverlayPageProps): Promise<Metadata> {
  return {
    title: `SnapScene Overlay - ${params.room}`,
    description: "OBS Studio Browser Source 1920x1080 Native Overlay View",
  };
}

export default function OverlayPage({ params }: OverlayPageProps) {
  return <OverlayCanvas room={params.room} />;
}
