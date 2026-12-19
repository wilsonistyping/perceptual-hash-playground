"use client";

interface IntervalSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  labeledValues: number[];
  formatValue?: (value: number) => string;
  formatTick?: (value: number) => string;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

export function IntervalSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  labeledValues,
  formatValue = (v) => `${v}%`,
  formatTick,
  onChange,
  disabled = false,
  className = "min-w-[200px] flex-1 max-w-[300px]",
}: IntervalSliderProps) {
  const ticks: number[] = [];
  for (let v = min; v <= max; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }

  const labelSet = new Set(labeledValues);
  const at = (v: number) => ((v - min) / (max - min)) * 100;
  // A range that crosses zero fills outward from zero, so no change shows as no fill.
  const origin = min < 0 && max > 0 ? 0 : min;
  const renderTick = formatTick ?? formatValue;

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-zinc-400">
          {label}
        </label>
        <span className="font-mono tabular-nums text-amber-300">
          {formatValue(value)}
        </span>
      </div>

      <div className="relative pt-0.5">
        <div className="relative h-4 flex items-center">
          <div className="mx-[7px] flex-1 h-[2px] bg-zinc-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{
                marginLeft: `${at(Math.min(origin, value))}%`,
                width: `${Math.abs(at(value) - at(origin))}%`,
              }}
            />
          </div>

          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            aria-valuetext={formatValue(value)}
            disabled={disabled}
            onChange={(e) => onChange(Number(e.target.value))}
            className="calibrated-slider absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>

        {/* Tick marks aligned to the exact thumb center travel range (7px inset each side) */}
        <div
          aria-hidden="true"
          className="relative mx-[7px] h-4 pointer-events-none"
        >
          {ticks.map((tick) => {
            const pos = ((tick - min) / (max - min)) * 100;
            const isMajor = labelSet.has(tick);
            const isActive = tick === value;
            return (
              <div
                key={tick}
                className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${pos}%` }}
              >
                <span
                  className={
                    isActive
                      ? "w-[1.5px] h-2 bg-amber-400"
                      : isMajor
                        ? "w-px h-2 bg-zinc-400"
                        : "w-px h-1 bg-zinc-600"
                  }
                />
                {isMajor && (
                  <span className="mt-0.5 text-[10px] leading-none font-mono tabular-nums text-zinc-400">
                    {renderTick(tick)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
