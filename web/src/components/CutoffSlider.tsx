"use client";

import type { Algorithm } from "@/lib/algorithms";
import { IntervalSlider } from "./IntervalSlider";

interface CutoffSliderProps {
  algorithm: Algorithm;
  label: string;
  value: number;
  onChange: (value: number) => void;
}

export function CutoffSlider({ algorithm, label, value, onChange }: CutoffSliderProps) {
  if (!algorithm.cutoff) return null;
  return (
    <IntervalSlider
      id={`cutoff-${algorithm.id}`}
      label={label}
      value={value}
      min={0}
      max={algorithm.cutoff.max}
      step={algorithm.cutoff.step}
      labeledValues={algorithm.cutoff.labels}
      formatValue={String}
      onChange={onChange}
      className="w-full"
    />
  );
}
