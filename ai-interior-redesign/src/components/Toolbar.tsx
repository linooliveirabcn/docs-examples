"use client";

import { ToolMode } from "@/types";

interface ToolbarProps {
  tool: ToolMode;
  onToolChange: (t: ToolMode) => void;
  brushSize: number;
  onBrushSizeChange: (n: number) => void;
  zoom: number;
  onFitToScreen: () => void;
  disabled?: boolean;

  /** Reabre a gaveta de controles no celular; ignorado no desktop. */
  onOpenMobilePanel: () => void;
}

const TOOLS: { id: ToolMode; label: string; title: string }[] = [
  { id: "brush", label: "Pincel", title: "Pincel — desenhe livremente sobre a área a corrigir" },
  { id: "rect", label: "Retângulo", title: "Retângulo — arraste para marcar uma área" },
  { id: "lasso", label: "Laço", title: "Laço poligonal — clique para adicionar pontos, dê duplo clique para fechar" },
  { id: "pan", label: "Mover", title: "Mover — arraste o canvas (ou segure espaço)" },
];

export default function Toolbar({
  tool,
  onToolChange,
  brushSize,
  onBrushSizeChange,
  zoom,
  onFitToScreen,
  disabled,
  onOpenMobilePanel,
}: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-white px-3 py-2 md:gap-3 md:px-4">
      <button
        type="button"
        onClick={onOpenMobilePanel}
        className="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 md:hidden"
      >
        Ajustes
      </button>

      <div className="flex gap-1 rounded-md border border-neutral-200 p-0.5">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            title={t.title}
            disabled={disabled}
            onClick={() => onToolChange(t.id)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              tool === t.id ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tool === "brush" && (
        <label className="flex items-center gap-2 text-xs text-neutral-600">
          Tamanho
          <input
            type="range"
            min={8}
            max={160}
            value={brushSize}
            onChange={(e) => onBrushSizeChange(Number(e.target.value))}
            disabled={disabled}
            className="w-24"
          />
          <span className="w-8 text-right tabular-nums">{brushSize}</span>
        </label>
      )}

      <div className="ml-auto flex items-center gap-3 text-xs text-neutral-500">
        <span className="tabular-nums">Zoom: {Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={onFitToScreen}
          className="rounded-md border border-neutral-300 px-2.5 py-1 font-medium text-neutral-700 hover:bg-neutral-100"
        >
          Ajustar à tela
        </button>
        <span className="hidden text-neutral-400 lg:inline">
          Scroll: zoom · Espaço+arrastar: mover · No celular: dois dedos
        </span>
      </div>
    </div>
  );
}
