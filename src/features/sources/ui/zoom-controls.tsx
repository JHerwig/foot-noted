"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from "./viewer-zoom";

const PERCENT = 100;

type ZoomControlsProps = {
  zoom: number;
  // One step of 25 % up (1) or down (-1).
  onStep: (direction: 1 | -1) => void;
  onZoomChange: (zoom: number) => void;
};

export function ZoomControls({ zoom, onStep, onZoomChange }: Readonly<ZoomControlsProps>) {
  const percent = Math.round(zoom * PERCENT);

  return (
    <div className="border-line bg-card/95 flex items-center gap-1 rounded-lg border p-1 shadow-sm">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Verkleinern"
        disabled={zoom <= MIN_ZOOM}
        onClick={() => onStep(-1)}
      >
        <Minus aria-hidden />
      </Button>
      <input
        type="range"
        aria-label="Zoom"
        aria-valuetext={`${percent} %`}
        className="accent-primary h-11 w-24 cursor-pointer"
        min={MIN_ZOOM * PERCENT}
        max={MAX_ZOOM * PERCENT}
        step={ZOOM_STEP * PERCENT}
        value={percent}
        onChange={(event) => onZoomChange(Number(event.target.value) / PERCENT)}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label="Vergrößern"
        disabled={zoom >= MAX_ZOOM}
        onClick={() => onStep(1)}
      >
        <Plus aria-hidden />
      </Button>
      <span className="w-12 text-center text-xs tabular-nums">{percent} %</span>
    </div>
  );
}
