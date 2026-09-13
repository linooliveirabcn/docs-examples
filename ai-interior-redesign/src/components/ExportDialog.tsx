"use client";

import { useMemo, useState } from "react";
import { Version } from "@/types";

const DPI_OPTIONS = [150, 300, 600];

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  currentVersion: Version;
  onRenderHighRes: () => void;
  isRenderingHighRes: boolean;
  onDownload: (opts: { widthCm: number; dpi: number; format: "png" | "jpeg" }) => Promise<void>;
  isExporting: boolean;
}

export default function ExportDialog({
  open,
  onClose,
  currentVersion,
  onRenderHighRes,
  isRenderingHighRes,
  onDownload,
  isExporting,
}: ExportDialogProps) {
  const [widthCm, setWidthCm] = useState(30);
  const [dpi, setDpi] = useState(300);
  const [format, setFormat] = useState<"png" | "jpeg">("png");

  const aspect = currentVersion.height / currentVersion.width;
  const heightCm = useMemo(() => widthCm * aspect, [widthCm, aspect]);
  const targetWidthPx = useMemo(() => Math.round((widthCm / 2.54) * dpi), [widthCm, dpi]);
  const targetHeightPx = useMemo(() => Math.round(targetWidthPx * aspect), [targetWidthPx, aspect]);

  const is4k = currentVersion.meta.resolution === "4K";

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-lg bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900">Exportar em alta resolução</h2>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-neutral-700">
            ✕
          </button>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentVersion.imageDataUrl}
          alt="Versão selecionada"
          className="max-h-48 w-full rounded border border-neutral-200 object-contain"
        />

        {!is4k ? (
          <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <p>
              Esta versão está em {currentVersion.meta.resolution}. Renderize em 4K antes de exportar para a
              melhor qualidade de impressão.
            </p>
            <button
              type="button"
              onClick={onRenderHighRes}
              disabled={isRenderingHighRes}
              className="self-start rounded-md bg-neutral-900 px-3 py-1.5 font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isRenderingHighRes ? "Renderizando em 4K…" : "Renderizar em 4K"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs text-neutral-600">
                Largura (cm)
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  value={widthCm}
                  onChange={(e) => setWidthCm(Math.max(0.1, Number(e.target.value) || 0))}
                  className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-neutral-600">
                DPI
                <select
                  value={dpi}
                  onChange={(e) => setDpi(Number(e.target.value))}
                  className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
                >
                  {DPI_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} dpi
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex gap-3 text-xs text-neutral-600">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={format === "png"} onChange={() => setFormat("png")} /> PNG
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={format === "jpeg"} onChange={() => setFormat("jpeg")} /> JPG (q95)
              </label>
            </div>

            <div className="rounded-md bg-neutral-50 p-3 text-xs text-neutral-600">
              <p>
                Dimensões finais: <strong>{targetWidthPx}×{targetHeightPx}px</strong>
              </p>
              <p>
                Tamanho de impressão: <strong>{widthCm.toFixed(1)}×{heightCm.toFixed(1)}cm</strong> a {dpi}dpi,
                sRGB.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onDownload({ widthCm, dpi, format })}
              disabled={isExporting}
              className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isExporting ? "Preparando arquivo…" : "Baixar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
