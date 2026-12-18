import { Check, X } from "lucide-react";

/** `wrong` marks an answer that disagrees with what the pictures really are. */
export function Verdict({ matches, wrong = false }: { matches: boolean; wrong?: boolean }) {
  const Icon = matches ? Check : X;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-200 whitespace-nowrap">
      <span
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-zinc-950 ${
          wrong ? "bg-bad" : matches ? "bg-good" : "bg-zinc-500"
        }`}
      >
        <Icon className="w-3 h-3" strokeWidth={3} />
      </span>
      {matches ? "Match" : "No match"}
    </span>
  );
}
