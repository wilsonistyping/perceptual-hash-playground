"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { ALGORITHMS } from "@/lib/algorithms";
import { LIBRARY } from "@/lib/library";

const link =
  "text-zinc-100 underline underline-offset-2 decoration-zinc-500 hover:decoration-zinc-200";

export function GuideDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="Guide"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="ml-auto mr-0 my-0 h-dvh max-h-none w-full max-w-[460px] bg-zinc-950 border-l border-zinc-800 text-zinc-300 backdrop:bg-black/60"
    >
      <div className="sticky top-0 h-11 px-4 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">Guide</h2>
        <button
          type="button"
          aria-label="Close guide"
          onClick={onClose}
          className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-5 text-[13px] leading-relaxed [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-zinc-100 [&_h3]:mb-1">
        <section>
          <h3>Perceptual hash</h3>
          <p>
            A short fingerprint of how a picture looks. Pictures that look alike get nearly the same
            fingerprint, so a copy can be found after it has been resized, compressed or lightly
            edited.
          </p>
        </section>

        <section>
          <h3>Distance</h3>
          <p>
            The number of answers that differ between two fingerprints, where 0 means they are
            identical. Unrelated pictures still agree on about half their answers by chance, the way
            two people flipping coins would. So 32 of 64 means nothing in common, and should not be
            read as 50% alike.
          </p>
        </section>

        <section>
          <h3>Cutoff</h3>
          <p>
            The largest distance that still counts as a match. Raising it finds more altered copies
            and also lets in more wrong pictures.
          </p>
        </section>

        <section>
          <h3>Methods</h3>
          <dl className="flex flex-col gap-2.5">
            {ALGORITHMS.map((algorithm) => (
              <div key={algorithm.id}>
                <dt className="font-medium text-zinc-100">{algorithm.name}</dt>
                <dd>{algorithm.method}</dd>
                <dd className="text-zinc-400">Weak spot: {algorithm.weakness}.</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h3>Finding copies online</h3>
          <p>
            A platform keeps a list of fingerprints of known pictures and checks each upload against
            it. The list can be shared without sharing the pictures.{" "}
            <a className={link} href="https://stopncii.org/faq/" target="_blank" rel="noreferrer">
              StopNCII
            </a>{" "}
            works this way: people fingerprint their own intimate pictures on their own device, and
            partner companies look for matches using PDQ and Microsoft&apos;s PhotoDNA.
          </p>
          <p className="mt-2">
            PhotoDNA&apos;s code is not public, so it isn&apos;t here. PDQ is{" "}
            <a
              className={link}
              href="https://github.com/facebook/ThreatExchange/tree/main/pdq"
              target="_blank"
              rel="noreferrer"
            >
              open source
            </a>
            .
          </p>
        </section>

        <section>
          <h3>Picture credits</h3>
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
        </section>
      </div>
    </dialog>
  );
}
