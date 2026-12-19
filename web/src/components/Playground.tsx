"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HelpCircle, SlidersHorizontal, ChevronDown } from "lucide-react";
import {
  ALGORITHMS,
  algorithmById,
  between,
  DEFAULT_CUTOFFS,
  mathPrints,
  type AlgorithmId,
  type Cutoffs,
} from "@/lib/algorithms";
import { applyEdit, NO_EDIT, type Edit } from "@/lib/edits";
import {
  hashLibrary,
  LIBRARY,
  loadEntry,
  makeReposts,
  mergeStress,
  pairDistances,
  runStressTest,
  usualRange,
  type Hashed,
  type LibraryEntry,
  type Ranges,
  type Repost,
  type StressResults,
} from "@/lib/library";
import { useLearned, useModel } from "@/lib/model";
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
type Source = "edit" | "other";

/** A picture, and the library entry it came from if it wasn't uploaded. */
interface Chosen {
  picture: Picture;
  entry: LibraryEntry | null;
}

const START_EDIT: Edit = { ...NO_EDIT, caption: true, jpeg: 25 };
const START_OTHER = LIBRARY.find(({ id }) => id === "mona-lisa-prado")!;

const messageFrom = (problem: unknown) =>
  problem instanceof Error ? problem.message : "Something went wrong. Reload the page.";

export function Playground() {
  const [view, setView] = useState<View>("compare");
  const [original, setOriginal] = useState<Chosen | null>(null);
  const [source, setSource] = useState<Source>("edit");
  const [edit, setEdit] = useState<Edit>(START_EDIT);
  const [edited, setEdited] = useState<Picture | null>(null);
  const [other, setOther] = useState<Chosen | null>(null);
  const [algorithmId, setAlgorithmId] = useState<AlgorithmId>("phash");
  const [cutoffs, setCutoffs] = useState<Cutoffs>(DEFAULT_CUTOFFS);
  const [library, setLibrary] = useState<Hashed[]>([]);
  const [reposts, setReposts] = useState<Repost[]>([]);
  const [stressOpened, setStressOpened] = useState(false);
  const [stress, setStress] = useState<{
    done: number;
    /** Whether this run had DINOHash's model; a run without it starts over once it loads. */
    withModel: boolean;
    byRepost: StressResults;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // Everything hashed in bulk is hashed again once DINOHash's model arrives.
  const modelReady = useModel().status === "ready";

  const choose = useCallback(
    async (load: Promise<Picture>, entry: LibraryEntry | null, place: (chosen: Chosen) => void) => {
      try {
        place({ picture: await load, entry });
        setError(null);
      } catch (problem) {
        setError(messageFrom(problem));
      }
    },
    [],
  );

  useEffect(() => {
    let stale = false;
    loadEntry(LIBRARY[0])
      .then((picture) => {
        if (!stale) setOriginal({ picture, entry: LIBRARY[0] });
      })
      .catch((problem) => {
        if (!stale) setError(messageFrom(problem));
      });
    return () => {
      stale = true;
    };
  }, []);

  useEffect(() => {
    let stale = false;
    hashLibrary(() => stale)
      .then((hashed) => {
        if (!stale) setLibrary(hashed);
      })
      .catch((problem) => {
        if (!stale) setError(messageFrom(problem));
      });
    return () => {
      stale = true;
    };
  }, [modelReady]);

  useEffect(() => {
    if (!original) return;
    let stale = false;
    const timer = setTimeout(() => {
      applyEdit(original.picture, edit)
        .then((picture) => {
          if (stale) URL.revokeObjectURL(picture.url);
          else setEdited(picture);
        })
        .catch((problem) => {
          if (!stale) setError(messageFrom(problem));
        });
    }, 40);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [original, edit]);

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
  }, [original, needsReposts, modelReady]);

  useEffect(() => {
    if (!stressOpened) return;
    let stale = false;
    runStressTest(
      () => stale,
      (done, byRepost) =>
        setStress((last) => ({
          done,
          withModel: modelReady,
          byRepost: mergeStress(last?.byRepost ?? null, byRepost),
        })),
    ).catch((problem) => {
      if (!stale) setError(messageFrom(problem));
    });
    return () => {
      stale = true;
    };
  }, [stressOpened, modelReady]);

  function changeView(next: View) {
    setView(next);
    setEditing(false);
    setError(null);
    if (next === "stress") setStressOpened(true);
  }

  function changeSource(next: Source) {
    setSource(next);
    if (next === "other" && !other) void choose(loadEntry(START_OTHER), START_OTHER, setOther);
  }

  const openEdit = useCallback((next: Edit) => {
    setEdit(next);
    setSource("edit");
    setView("compare");
  }, []);

  const openEntry = useCallback(
    (entry: LibraryEntry) => {
      void choose(loadEntry(entry), entry, (chosen) => {
        setOther(chosen);
        setSource("other");
        setView("compare");
      });
    },
    [choose],
  );

  const pairs = useMemo(() => (library.length > 0 ? pairDistances(library) : null), [library]);
  const ranges = useMemo<Ranges>(
    () =>
      pairs
        ? Object.fromEntries(
            ALGORITHMS.filter(({ id }) => pairs.unrelated[id].length > 0).map(({ id }) => [
              id,
              usualRange(pairs.unrelated[id]),
            ]),
          )
        : {},
    [pairs],
  );

  const candidate = source === "edit" ? edited : (other?.picture ?? null);
  const learned = {
    original: useLearned(original?.picture ?? null),
    candidate: useLearned(candidate),
  };
  const originalPrints = useMemo(
    () => original && { ...mathPrints(original.picture), dinohash: learned.original?.bits ?? null },
    [original, learned.original],
  );
  const candidatePrints = useMemo(
    () => candidate && { ...mathPrints(candidate), dinohash: learned.candidate?.bits ?? null },
    [candidate, learned.candidate],
  );

  return (
    <div className="flex-1 flex flex-col">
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
            ? "flex-1 grid content-start lg:content-stretch lg:grid-cols-[300px_minmax(0,1fr)] bg-zinc-950"
            : "flex-1 flex flex-col lg:flex-row gap-3 p-3"
        }
      >
        <aside
          className={
            view === "compare"
              ? "min-w-0 bg-[#141416] border-zinc-800 border-b lg:border-b-0 lg:border-r"
              : "w-full lg:w-[300px] shrink-0"
          }
        >
          {view === "compare" && originalPrints && candidatePrints && (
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
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-zinc-200">Original</span>
                <PicturePicker
                  label="Original"
                  picture={original?.picture ?? null}
                  entry={original?.entry ?? null}
                  onPick={(entry) => void choose(loadEntry(entry), entry, setOriginal)}
                  onUpload={(file) => void choose(loadPicture(file, file.name), null, setOriginal)}
                />
              </div>
            )}

            {view === "compare" && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-200">Candidate</span>
                  <Segmented
                    label="Candidate"
                    value={source}
                    onChange={changeSource}
                    options={[
                      { id: "edit", label: "Edited copy" },
                      { id: "other", label: "Other picture" },
                    ]}
                  />
                </div>
                {source === "edit" ? (
                  <EditControls edit={edit} onChange={setEdit} />
                ) : (
                  <PicturePicker
                    label="Candidate"
                    picture={other?.picture ?? null}
                    entry={other?.entry ?? null}
                    onPick={(entry) => void choose(loadEntry(entry), entry, setOther)}
                    onUpload={(file) => void choose(loadPicture(file, file.name), null, setOther)}
                  />
                )}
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

        <div className="flex-1 min-w-0 flex flex-col gap-3">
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
              learned={learned}
              value={between(algorithmById[algorithmId], originalPrints, candidatePrints)}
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
              done={stress?.withModel === modelReady ? stress.done : 0}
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
