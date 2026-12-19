"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { ALGORITHMS, type AlgorithmId } from "@/lib/algorithms";
import { LIBRARY } from "@/lib/library";

const link =
  "text-zinc-100 underline underline-offset-2 decoration-zinc-500 hover:decoration-zinc-200";

const features: Record<AlgorithmId, string> = {
  sha256: "File bytes",
  color: "Average red, green and blue",
  ahash: "Brightness across 64 squares",
  dhash: "Brightness changes across rows",
  phash: "64 patterns of light and dark",
  pdq: "256 patterns of light and dark",
};

const example = ["10110010", "10010110"];

export function GuideDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="Guide"
      onClose={onClose}
      onClick={(event) => {
        // Only the backdrop closes it. Empty space inside the drawer is also the dialog element.
        if (event.clientX < event.currentTarget.getBoundingClientRect().left) onClose();
      }}
      className="ml-auto mr-0 my-0 h-dvh max-h-none w-full max-w-[460px] bg-zinc-950 border-l border-zinc-800 text-zinc-300 overscroll-contain [color-scheme:dark] backdrop:bg-black/60"
    >
      <div className="sticky top-0 z-10 h-11 px-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">Guide</h2>
        <button
          type="button"
          aria-label="Close guide"
          onClick={onClose}
          className="p-2 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col gap-4 p-4 text-[13px] leading-snug [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-zinc-100">
        <section>
          <h3>Perceptual hash</h3>
          <p>
            A fingerprint of how a picture looks. A resized or compressed copy can keep nearly
            the same fingerprint.
          </p>
        </section>

        <section>
          <h3>Bit distance</h3>
          <p>The number of bits that differ. Unrelated pictures can share half their bits by chance.</p>
          <div className="my-2 rounded-md border border-zinc-800 bg-zinc-900 p-2.5">
            {example.map((bits, row) => (
              <div key={bits} className="mb-1 grid grid-cols-[4.5rem_repeat(8,1fr)] items-center gap-1 text-xs">
                Picture {row + 1}
                {bits.split("").map((bit, i) => (
                  <span
                    key={i}
                    className={`rounded-xs py-1 text-center font-mono ${
                      example[0][i] !== example[1][i]
                        ? "bg-flip text-zinc-950"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {bit}
                  </span>
                ))}
              </div>
            ))}
            <dl className="mt-3 flex items-center justify-between text-xs text-zinc-400 [&_dd]:font-mono">
              <div>
                <dt>Matching bits</dt>
                <dd className="text-zinc-100">6/8</dd>
              </div>
              <div>
                <dt>Distance</dt>
                <dd className="text-pink-400">2</dd>
              </div>
              <div>
                <dt>Cutoff</dt>
                <dd className="text-amber-300">2</dd>
              </div>
              <div>
                <dt className="sr-only">Result</dt>
                <dd className="flex items-center gap-1 text-green-400">
                  <Check size={15} /> Match
                </dd>
              </div>
            </dl>
          </div>
          <h3>Cutoff</h3>
          <p>
            The largest distance that counts as a match. Raising it can find more copies
            but also cause more false matches.
          </p>
        </section>

        <section>
          <h3>Methods</h3>
          {ALGORITHMS.map((algorithm) => (
            <details key={algorithm.id} className="group border-b border-zinc-800">
              <summary className="flex cursor-pointer list-none items-center gap-1 py-2 text-xs">
                <span className="w-24 shrink-0 font-medium text-zinc-100">{algorithm.name}</span>
                <span>{features[algorithm.id]}</span>
                <ChevronDown size={14} className="ml-auto shrink-0 group-open:rotate-180" />
              </summary>
              <p className="pb-1">{algorithm.method}</p>
              <p className="pb-2 text-zinc-400">{algorithm.weakness}</p>
            </details>
          ))}
        </section>

        <section>
          <h3>Finding copies online</h3>
          <p>
            <a className={link} href="https://stopncii.org/faq/" target="_blank" rel="noreferrer">
              StopNCII
            </a>{" "}
            creates fingerprints of intimate pictures on your device. Its partners check uploads
            against those fingerprints using{" "}
            <a
              className={link}
              href="https://github.com/facebook/ThreatExchange/tree/main/pdq"
              target="_blank"
              rel="noreferrer"
            >
              PDQ
            </a>{" "}
            and Microsoft&apos;s PhotoDNA.
          </p>
        </section>

        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-semibold text-zinc-100">
            Picture credits
            <ChevronDown size={16} className="group-open:rotate-180" />
          </summary>
          <ul className="text-xs flex flex-col gap-1">
            {LIBRARY.map(({ id, title, note, credit }) => (
              <li key={id}>
                {credit ? (
                  <a className={link} href={credit.source} target="_blank" rel="noreferrer">
                    {title}, {note}
                  </a>
                ) : (
                  <span className="text-zinc-100">
                    {title}, {note}
                  </span>
                )}
                {credit && (
                  <span className="text-zinc-400">
                    {" "}
                    {[credit.author, credit.license].filter(Boolean).join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </dialog>
  );
}
