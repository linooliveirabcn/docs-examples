"use client";

import { useState } from "react";
import Dropzone from "./Dropzone";

interface AnnotationPopoverProps {
  x: number;
  y: number;
  containerWidth: number;
  containerHeight: number;
  onApply: (prompt: string, referenceFile: File | null) => void;
  onCancel: () => void;
}

const POPOVER_WIDTH = 280;

export default function AnnotationPopover({
  x,
  y,
  containerWidth,
  containerHeight,
  onApply,
  onCancel,
}: AnnotationPopoverProps) {
  const [prompt, setPrompt] = useState("");
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | undefined>(undefined);

  const left = Math.min(Math.max(8, x - POPOVER_WIDTH / 2), containerWidth - POPOVER_WIDTH - 8);
  const top = Math.min(Math.max(8, y + 12), containerHeight - 220);

  return (
    <div
      className="absolute z-20 flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-lg"
      style={{ left, top, width: POPOVER_WIDTH }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <p className="text-xs font-semibold text-neutral-700">O que precisa ser ajustado aqui?</p>
      <textarea
        autoFocus
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Descreva o ajuste desejado nesta área…"
        rows={3}
        className="w-full resize-none rounded border border-neutral-300 px-2 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
      />

      <Dropzone
        compact
        label="Referência local (opcional)"
        hint="usa Gemini em vez do Flux Fill"
        previewUrl={referencePreview}
        onFile={(file) => {
          setReferenceFile(file);
          setReferencePreview(URL.createObjectURL(file));
        }}
      />

      <div className="mt-1 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => onApply(prompt, referenceFile)}
          disabled={!prompt.trim() && !referenceFile}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}
