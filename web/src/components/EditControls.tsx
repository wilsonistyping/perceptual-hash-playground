"use client";

import {
  Contrast,
  FlipHorizontal2,
  MessageSquareText,
  RotateCcw,
  RotateCw,
  Smartphone,
  Smile,
  type LucideIcon,
} from "lucide-react";
import { isUntouched, NO_EDIT, type Edit } from "@/lib/edits";
import { IntervalSlider } from "./IntervalSlider";

type Toggle = "mirror" | "blackAndWhite" | "sticker" | "caption" | "screenshot";

const TOGGLES: { key: Toggle; label: string; icon: LucideIcon }[] = [
  { key: "mirror", label: "Mirror", icon: FlipHorizontal2 },
  { key: "caption", label: "Caption", icon: MessageSquareText },
  { key: "sticker", label: "Sticker", icon: Smile },
  { key: "screenshot", label: "Screenshot", icon: Smartphone },
  { key: "blackAndWhite", label: "Grayscale", icon: Contrast },
];

type Slider = "crop" | "tilt" | "brightness" | "blur" | "size" | "jpeg";

const SLIDERS: {
  key: Slider;
  label: string;
  min: number;
  max: number;
  step: number;
  labels: number[];
  format: (value: number) => string;
  tick?: (value: number) => string;
}[] = [
  {
    key: "crop",
    label: "Crop",
    min: 0,
    max: 60,
    step: 5,
    labels: [0, 20, 40, 60],
    format: (v) => `${v}%`,
  },
  {
    key: "tilt",
    label: "Tilt",
    min: 0,
    max: 30,
    step: 1,
    labels: [0, 10, 20, 30],
    format: (v) => `${v}°`,
  },
  {
    key: "brightness",
    label: "Brightness",
    min: -80,
    max: 80,
    step: 10,
    labels: [-80, -40, 0, 40, 80],
    format: (v) => `${v > 0 ? "+" : ""}${v}%`,
    tick: String,
  },
  {
    key: "blur",
    label: "Blur",
    min: 0,
    max: 20,
    step: 1,
    labels: [0, 5, 10, 15, 20],
    format: (v) => `${v} px`,
    tick: String,
  },
  {
    key: "size",
    label: "Size",
    min: 10,
    max: 100,
    step: 10,
    labels: [10, 40, 70, 100],
    format: (v) => `${v}%`,
  },
  {
    key: "jpeg",
    label: "JPEG quality",
    min: 5,
    max: 100,
    step: 5,
    labels: [5, 25, 50, 75, 100],
    format: (v) => (v === 100 ? "Off" : `${v}`),
  },
];

interface EditControlsProps {
  edit: Edit;
  onChange: (edit: Edit) => void;
}

const toggleClass = (active: boolean) =>
  `h-8 px-1.5 inline-flex items-center gap-1 rounded-md border text-xs transition-colors ${
    active
      ? "bg-amber-400/15 border-amber-400/60 text-amber-100"
      : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600"
  }`;

export function EditControls({ edit, onChange }: EditControlsProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1">
        {TOGGLES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={edit[key]}
            onClick={() => onChange({ ...edit, [key]: !edit[key] })}
            className={toggleClass(edit[key])}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-label={`Turn 90°, now ${edit.turn}°`}
          onClick={() => onChange({ ...edit, turn: ((edit.turn + 90) % 360) as Edit["turn"] })}
          className={toggleClass(edit.turn !== 0)}
        >
          <RotateCw className="w-3.5 h-3.5 shrink-0" />
          {edit.turn === 0 ? "Turn" : `${edit.turn}°`}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-3 px-1.5 my-1">
        {SLIDERS.map((slider) => (
          <IntervalSlider
            key={slider.key}
            id={`edit-${slider.key}`}
            label={slider.label}
            value={edit[slider.key]}
            min={slider.min}
            max={slider.max}
            step={slider.step}
            labeledValues={slider.labels}
            formatValue={slider.format}
            formatTick={slider.tick}
            onChange={(value) => onChange({ ...edit, [slider.key]: value })}
            className="w-full"
          />
        ))}
      </div>

      <button
        type="button"
        disabled={isUntouched(edit)}
        onClick={() => onChange(NO_EDIT)}
        className="self-start inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 disabled:opacity-35"
      >
        <RotateCcw className="w-3 h-3" />
        Reset
      </button>
    </div>
  );
}
