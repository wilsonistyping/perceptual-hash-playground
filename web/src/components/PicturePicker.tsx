"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Upload } from "lucide-react";
import { LIBRARY, libraryUrl, type LibraryEntry } from "@/lib/library";
import type { Picture } from "@/lib/picture";

interface PicturePickerProps {
  label: string;
  picture: Picture | null;
  entry: LibraryEntry | null;
  onPick: (entry: LibraryEntry) => void;
  onUpload: (file: File) => void;
}

export function PicturePicker({ label, picture, entry, onPick, onUpload }: PicturePickerProps) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function upload(files: FileList | null) {
    if (!files?.[0]) return;
    onUpload(files[0]);
    setOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className="relative min-w-0 grow"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        upload(event.dataTransfer.files);
      }}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${picture?.name ?? "none"}`}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-2.5 p-1.5 rounded-md bg-zinc-900 border text-left transition-colors ${
          dragging ? "border-amber-400" : "border-zinc-800 hover:border-zinc-600"
        }`}
      >
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture.url} alt="" className="w-12 h-12 object-cover rounded-[3px] bg-zinc-950" />
        ) : (
          <span className="w-12 h-12 rounded-[3px] bg-zinc-800" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-zinc-200">{label}</span>
          <span className="block text-xs text-zinc-300 truncate">{picture?.name ?? "Choose"}</span>
          <span className="block text-[11px] text-zinc-400 truncate">
            {entry ? entry.note : picture && `${picture.width}×${picture.height}`}
          </span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 mr-1 text-zinc-500" />
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label={`Upload ${label.toLowerCase()}`}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          upload(event.target.files);
          event.target.value = "";
        }}
      />

      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute z-30 left-0 top-full mt-1 w-[min(436px,calc(100vw-48px))] lg:w-[274px] rounded-md bg-zinc-950 border border-zinc-700 shadow-2xl"
        >
          <div className="grid grid-cols-6 lg:grid-cols-5 gap-1 p-2 max-h-[min(32vh,300px)] overflow-y-auto">
            {LIBRARY.map((option) => (
              <button
                key={option.id}
                type="button"
                title={`${option.title}, ${option.note}`}
                aria-label={`${option.title}, ${option.note}`}
                onClick={() => {
                  onPick(option);
                  setOpen(false);
                }}
                className={`aspect-square rounded-[3px] overflow-hidden border ${
                  option.id === entry?.id ? "border-amber-400" : "border-transparent hover:border-zinc-400"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={libraryUrl(option)}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-1 p-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload
            </button>
            <span className="text-[11px] text-zinc-500">Uploads stay in this browser</span>
          </div>
        </div>
      )}
    </div>
  );
}
