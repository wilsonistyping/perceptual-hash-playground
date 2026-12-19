"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HelpCircle, SlidersHorizontal, ChevronDown, Link2, Unlink2 } from "lucide-react";
import {
  ALGORITHMS,
  algorithmById,
  DEFAULT_CUTOFFS,
  distance,
  fingerprint,
  type AlgorithmId,
  type Cutoffs,
} from "@/lib/algorithms";
import { applyEdit, isUntouched, NO_EDIT, type Edit } from "@/lib/edits";
import {
  hashLibrary,
  LIBRARY,
  loadEntry,
  makeReposts,
  pairDistances,
  runStressTest,
  usualRange,
  type Distances,
  type Hashed,
  type LibraryEntry,
  type Ranges,
  type Repost,
} from "@/lib/library";
import { loadPicture, type Picture } from "@/lib/picture";
import { CutoffSlider } from "./CutoffSlider";
import { EditControls } from "./EditControls";
import { GuideDrawer } from "./GuideDrawer";
import { MethodPicker } from "./MethodPicker";
import { PicturePicker } from "./PicturePicker";
import { SearchControls, SearchView } from "./SearchView";
import { Segmented } from "./Segmented";
import { StressView } from "./StressView";
import { TracePanel } from "./TracePanel";

type View = "compare" | "search" | "stress";

/** A picture, and the library entry it came from if it wasn't uploaded. */
interface Chosen {
  picture: Picture;
  entry: LibraryEntry | null;
}

// The first view shows an edit already applied, so the methods have something to disagree on.
const START_EDIT: Edit = { ...NO_EDIT, caption: true, jpeg: 25 };

const messageFrom = (problem: unknown) =>
  problem instanceof Error ? problem.message : "Something went wrong. Reload the page.";

export function Playground() {
  const [view, setView] = useState<View>("compare");
  const [original, setOriginal] = useState<Chosen | null>(null);
  // A null selection follows Picture 1, including when it is an upload.
  const [second, setSecond] = useState<Chosen | null>(null);
  const base = second ?? original;
  const [edit, setEdit] = useState<Edit>(START_EDIT);
  const [edited, setEdited] = useState<{ of: Picture; picture: Picture } | null>(null);
  const requests = useRef({ first: 0, second: 0 });
  const [algorithmId, setAlgorithmId] = useState<AlgorithmId>("phash");
  const [cutoffs, setCutoffs] = useState<Cutoffs>(DEFAULT_CUTOFFS);
  const [library, setLibrary] = useState<Hashed[]>([]);
  const [reposts, setReposts] = useState<Repost[]>([]);
  const [stress, setStress] = useState<{
    done: number;
    byRepost: Record<string, Distances>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const stressStarted = useRef(false);

  const choose = useCallback(
    async (target: "first" | "second" | "search", load: Promise<Picture>, entry: LibraryEntry | null) => {
      const slot = target === "search" ? "second" : target;
      const request = ++requests.current[slot];
      try {
        const picture = await load;
        if (request !== requests.current[slot]) {
          URL.revokeObjectURL(picture.url);
          return;
        }
        if (slot === "first") setOriginal({ picture, entry });
        else setSecond({ picture, entry });
        if (target === "search") {
          setEdit(NO_EDIT);
          setView("compare");
          setEditing(false);
        }
        setError(null);
      } catch (problem) {
        if (request !== requests.current[slot]) return;
        setError(messageFrom(problem));
      }
    },
    [],
  );

  useEffect(() => {
    let stale = false;
    loadEntry(LIBRARY[0])
      .then((picture) => {
        if (!stale && !requests.current.first) setOriginal({ picture, entry: LIBRARY[0] });
        else URL.revokeObjectURL(picture.url);
        return hashLibrary(() => stale);
      })
      .then((hashed) => {
        if (!stale) setLibrary(hashed);
      })
      .catch((problem) => {
        if (!stale) setError(messageFrom(problem));
      });
    return () => {
      stale = true;
    };
  }, []);

  useEffect(() => {
    if (!base || isUntouched(edit)) return;
    let stale = false;
    const timer = setTimeout(() => {
      applyEdit(base.picture, edit)
        .then((picture) => {
          if (stale) URL.revokeObjectURL(picture.url);
          else setEdited({ of: base.picture, picture });
        })
        .catch((problem) => {
          if (!stale) setError(messageFrom(problem));
        });
    }, 40);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [base, edit]);

  useEffect(() => {
    if (edited) return () => URL.revokeObjectURL(edited.picture.url);
  }, [edited]);

  // Search and the stress test both show the original's edited copies.
  const needsReposts = view !== "compare";
  useEffect(() => {
    if (!original || !needsReposts) return;
    let stale = false;
    makeReposts(original.picture, () => stale)
      .then((made) => {
        if (!stale) setReposts(made);
      })
      .catch((problem) => {
        if (!stale) setError(messageFrom(problem));
      });
    return () => {
      stale = true;
    };
  }, [original, needsReposts]);

  function changeView(next: View) {
    setView(next);
    setEditing(false);
    setError(null);
    if (next === "stress" && !stressStarted.current) {
      stressStarted.current = true;
      runStressTest((done, byRepost) => setStress({ done, byRepost })).catch((problem) => {
        stressStarted.current = false;
        setError(messageFrom(problem));
      });
    }
  }

  const openEdit = useCallback((next: Edit) => {
    requests.current.second++;
    setSecond(null);
    setEdit(next);
    setView("compare");
    setEditing(false);
    setError(null);
  }, []);

  const openEntry = useCallback(
    (entry: LibraryEntry) => void choose("search", loadEntry(entry), entry),
    [choose],
  );

  const pairs = useMemo(() => (library.length > 0 ? pairDistances(library) : null), [library]);
  const ranges = useMemo<Ranges>(
    () =>
      pairs
        ? Object.fromEntries(ALGORITHMS.map(({ id }) => [id, usualRange(pairs.unrelated[id])]))
        : {},
    [pairs],
  );

  // While a new edit renders, the last edited picture stays up. Falling back to the unedited
  // picture would show a perfect match for a moment.
  const candidate = isUntouched(edit) ? base?.picture : edited?.picture;
  // That last picture was edited from a different one: dim the results until the new edit lands.
  const stale = !isUntouched(edit) && !!edited && edited.of !== base?.picture && !error;
  const originalPrints = useMemo(() => original && fingerprint(original.picture), [original]);
  const candidatePrints = useMemo(() => candidate && fingerprint(candidate), [candidate]);

  return (
    <div className={`flex flex-col ${view === "compare" ? "flex-1 lg:flex-none lg:h-dvh" : "flex-1"}`}>
      <header className="min-h-11 px-4 py-1.5 border-b border-zinc-800/90 bg-zinc-950 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <h1 className="text-sm font-semibold tracking-tight">Perceptual Hash Playground</h1>
        <div className="flex items-center gap-2">
          <Segmented
            label="View"
            value={view}
            onChange={changeView}
            options={[
              { id: "compare", label: "Compare" },
              { id: "search", label: "Search" },
              { id: "stress", label: "Stress test" },
            ]}
          />
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800"
          >
            <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            Guide
          </button>
        </div>
      </header>

      <main
        className={
          view === "compare"
            ? "flex-1 min-h-0 grid content-start lg:content-stretch lg:grid-cols-[300px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] bg-zinc-950"
            : "flex-1 flex flex-col lg:flex-row gap-3 p-3"
        }
      >
        <aside
          className={
            view === "compare"
              ? "min-w-0 min-h-0 lg:overflow-y-auto bg-[#141416] border-zinc-800 border-b lg:border-b-0 lg:border-r"
              : "w-full lg:w-[300px] shrink-0"
          }
        >
          {view === "compare" && originalPrints && candidatePrints && (
            <div className={`transition-opacity ${stale ? "opacity-40" : ""}`}>
              <MethodPicker
                original={originalPrints}
                candidate={candidatePrints}
                cutoffs={cutoffs}
                selected={algorithmId}
                onSelect={(id) => {
                  setAlgorithmId(id);
                  setEditing(false);
                }}
              />
            </div>
          )}
          {view === "compare" && (
            <button
              type="button"
              className="w-full flex items-center gap-2 px-3 py-2 text-sm lg:hidden"
              aria-expanded={editing}
              onClick={() => setEditing(!editing)}
            >
              <SlidersHorizontal size={16} />
              Pictures
              <span className="ml-auto truncate text-zinc-400 text-xs">
                {original?.picture.name} / {candidate?.name}
              </span>
              <ChevronDown size={16} className={editing ? "rotate-180" : ""} />
            </button>
          )}
          <div
            className={
              view === "compare"
                ? `px-3 pb-3 lg:pt-2.5 flex-col gap-2.5 ${editing ? "flex" : "hidden lg:flex"}`
                : "rounded-md bg-zinc-950 border border-zinc-800/90 p-2.5 flex flex-col gap-2.5"
            }
          >
            {view !== "stress" && (
              <PicturePicker
                label="Picture 1"
                picture={original?.picture ?? null}
                entry={original?.entry ?? null}
                onPick={(entry) => void choose("first", loadEntry(entry), entry)}
                onUpload={(file) => void choose("first", loadPicture(file, file.name), null)}
              />
            )}

            {view === "compare" && (
              <>
                <div className="flex items-center gap-1">
                  <PicturePicker
                    label="Picture 2"
                    picture={base?.picture ?? null}
                    entry={base?.entry ?? null}
                    onPick={(entry) => void choose("second", loadEntry(entry), entry)}
                    onUpload={(file) => void choose("second", loadPicture(file, file.name), null)}
                  />
                  <button
                    type="button"
                    aria-label="Link Picture 2 to Picture 1"
                    aria-pressed={!second}
                    title={second ? "Link to Picture 1" : "Unlink from Picture 1"}
                    disabled={!original}
                    onClick={() => {
                      requests.current.second++;
                      setSecond(second ? null : original);
                    }}
                    className="p-2 rounded-md border border-zinc-800 text-zinc-400 hover:border-zinc-600 aria-pressed:border-amber-400/60 aria-pressed:text-amber-300 aria-pressed:bg-amber-400/10"
                  >
                    {second ? <Unlink2 size={16} /> : <Link2 size={16} />}
                  </button>
                </div>
                <EditControls edit={edit} onChange={setEdit} />
              </>
            )}

            {view === "search" && (
              <SearchControls
                algorithmId={algorithmId}
                onAlgorithm={setAlgorithmId}
                cutoffs={cutoffs}
                onCutoff={(id, value) => setCutoffs({ ...cutoffs, [id]: value })}
              />
            )}

            {view === "stress" && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">Cutoffs</span>
                  <button
                    type="button"
                    disabled={cutoffs === DEFAULT_CUTOFFS}
                    onClick={() => setCutoffs(DEFAULT_CUTOFFS)}
                    className="text-zinc-400 hover:text-zinc-200 disabled:opacity-35"
                  >
                    Reset
                  </button>
                </div>
                {ALGORITHMS.map((algorithm) => (
                  <CutoffSlider
                    key={algorithm.id}
                    algorithm={algorithm}
                    label={algorithm.name}
                    value={cutoffs[algorithm.id]}
                    onChange={(value) => setCutoffs({ ...cutoffs, [algorithm.id]: value })}
                  />
                ))}
              </>
            )}

            {error && view !== "compare" && (
              <p
                role="alert"
                className="p-2 rounded-md bg-red-950/60 border border-red-900/80 text-xs text-red-200"
              >
                {error}
              </p>
            )}
          </div>
        </aside>

        <div
          aria-busy={stale}
          className={`flex-1 min-w-0 flex flex-col gap-3 transition-opacity ${stale ? "opacity-40" : ""} ${
            view === "compare" ? "min-h-0 lg:overflow-y-auto lg:[scrollbar-gutter:stable]" : ""
          }`}
        >
          {view === "compare" && error && (
            <p role="alert" className="px-4 pt-3 text-sm text-red-300">
              {error}
            </p>
          )}
          {view === "compare" && original && originalPrints && candidate && candidatePrints && (
            <TracePanel
              key={algorithmId}
              algorithm={algorithmById[algorithmId]}
              original={original.picture}
              candidate={candidate}
              value={distance(
                algorithmById[algorithmId],
                originalPrints[algorithmId],
                candidatePrints[algorithmId],
              )}
              cutoff={cutoffs[algorithmId]}
              range={ranges[algorithmId]}
            />
          )}
          {view === "search" && originalPrints && (
            <SearchView
              algorithmId={algorithmId}
              cutoff={cutoffs[algorithmId]}
              original={originalPrints}
              entry={original?.entry ?? null}
              library={library}
              reposts={reposts}
              onOpenEntry={openEntry}
              onOpenEdit={openEdit}
            />
          )}
          {view === "stress" && (
            <StressView
              cutoffs={cutoffs}
              byRepost={stress?.byRepost ?? null}
              done={stress?.done ?? 0}
              pairs={pairs}
              reposts={reposts}
              onOpen={(next, algorithm) => {
                setAlgorithmId(algorithm);
                openEdit(next);
              }}
            />
          )}
        </div>
      </main>

      <GuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
