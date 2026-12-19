import { Check, X } from "lucide-react";

export function Verdict({ matches }: { matches: boolean }) {
  const Icon = matches ? Check : X;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-100 whitespace-nowrap">
      <span
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-zinc-950 ${
          matches ? "bg-good" : "bg-bad"
        }`}
      >
        <Icon className="w-3 h-3" strokeWidth={3} />
      </span>
      {matches ? "Match" : "No match"}
    </span>
  );
}
