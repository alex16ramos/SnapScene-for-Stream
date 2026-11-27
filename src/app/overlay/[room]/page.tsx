import React from "react";
import { OverlayCanvas } from "@/components/overlay/OverlayCanvas";
import type { Metadata } from "next";

interface OverlayPageProps {
  params: {
    room: string;
  };
}

export async function generateMetadata({
  params,
}: OverlayPageProps): Promise<Metadata> {
  return {
    title: `SnapScene Overlay - ${params.room}`,
    description: "OBS Studio Browser Source Overlay View",
  };
}

export default function OverlayPage({ params }: OverlayPageProps) {
  return <OverlayCanvas room={params.room} />;
}
