import React from "react";
import { ControlPanel } from "@/components/control/ControlPanel";
import type { Metadata } from "next";

interface ControlPageProps {
  params: {
    room: string;
  };
}

export async function generateMetadata({
  params,
}: ControlPageProps): Promise<Metadata> {
  return {
    title: `SnapScene Control - ${params.room}`,
    description: "Panel de control en tiempo real para OBS Studio",
  };
}

export default function ControlPage({ params }: ControlPageProps) {
  return <ControlPanel room={params.room} />;
}
