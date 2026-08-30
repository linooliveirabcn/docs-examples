"use client";

import { Version } from "@/types";

interface HistoryStripProps {
  versions: Version[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export default function HistoryStrip({ versions, currentIndex, onSelect, onUndo, onRedo }: HistoryStripProps) {
  if (versions.length === 0) return null;

  return (
    <div className="flex items-center gap-3 border-t border-neutral-200 bg-white px-4 py-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={currentIndex <= 0}
          onClick={onUndo}
          title="Desfazer"
          className="rounded-md border border-neutral-300 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ↶ Desfazer
        </button>
        <button
          type="button"
          disabled={currentIndex >= versions.length - 1}
          onClick={onRedo}
          title="Refazer"
          className="rounded-md border border-neutral-300 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ↷ Refazer
        </button>
      </div>

      <div className="flex flex-1 gap-2 overflow-x-auto py-1">
        {versions.map((v, idx) => (
          <button
            key={v.id}
            type="button"
            onClick={() => onSelect(idx)}
            title={v.label}
            className={`group flex shrink-0 flex-col items-center gap-1 rounded-md border p-1 transition-colors ${
              idx === currentIndex ? "border-neutral-900" : "border-transparent hover:border-neutral-300"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={v.imageDataUrl}
              alt={v.label}
              className="h-14 w-20 rounded object-cover"
            />
            <span
              className={`max-w-20 truncate text-[10px] ${
                idx === currentIndex ? "font-semibold text-neutral-900" : "text-neutral-500"
              }`}
            >
              {v.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
