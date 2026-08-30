"use client";

import { BaseImageInfo, ReferenceImageInput } from "@/types";
import Dropzone from "./Dropzone";
import ReferenceImagesEditor from "./ReferenceImagesEditor";

interface ControlsPanelProps {
  baseImage?: BaseImageInfo;
  onBaseImageFile: (file: File) => void;

  instructions: string;
  onInstructionsChange: (v: string) => void;
  style: string;
  onStyleChange: (v: string) => void;
  palette: string;
  onPaletteChange: (v: string) => void;
  lighting: string;
  onLightingChange: (v: string) => void;

  referenceImages: ReferenceImageInput[];
  onAddReference: (file: File) => void;
  onReplaceReferenceImage: (id: string, file: File) => void;
  onUpdateReference: (id: string, patch: Partial<ReferenceImageInput>) => void;
  onRemoveReference: (id: string) => void;

  draftMode: boolean;
  onDraftModeChange: (v: boolean) => void;

  canGenerate: boolean;
  isGenerating: boolean;
  onGenerate: () => void;

  canExport: boolean;
  onOpenExport: () => void;

  /** Fecha a gaveta de controles no celular; ignorado no desktop. */
  onCloseMobilePanel: () => void;

  onLogout: () => void;
}

export default function ControlsPanel(props: ControlsPanelProps) {
  const totalInputImages = 1 + props.referenceImages.length;

  return (
    <aside className="flex h-full w-full shrink-0 flex-col gap-6 overflow-y-auto border-neutral-200 bg-neutral-50 p-4 md:w-[380px] md:border-r">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-neutral-900">Redesign de Interiores com IA</h1>
          <p className="text-xs text-neutral-500">
            Envie uma foto do ambiente, descreva as mudanças e gere o redesenho.
          </p>
        </div>
        <button
          type="button"
          onClick={props.onCloseMobilePanel}
          className="shrink-0 rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 md:hidden"
        >
          Ver imagem
        </button>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-800">1. Imagem base</h2>
        <Dropzone
          label="Toque para escolher, ou arraste uma foto do ambiente"
          hint="JPG, PNG ou WEBP — imagens grandes são reduzidas automaticamente"
          onFile={props.onBaseImageFile}
          previewUrl={props.baseImage?.dataUrl}
        />
        {props.baseImage && (
          <p className="text-xs text-neutral-500">
            {props.baseImage.width}×{props.baseImage.height}px — clique para trocar a imagem
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-800">2. Instruções</h2>
        <textarea
          value={props.instructions}
          onChange={(e) => props.onInstructionsChange(e.target.value)}
          placeholder="Descreva as mudanças desejadas no ambiente…"
          rows={4}
          className="w-full resize-none rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none"
        />
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={props.style}
            onChange={(e) => props.onStyleChange(e.target.value)}
            placeholder="Estilo (opcional) — ex: escandinavo"
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
          />
          <input
            type="text"
            value={props.palette}
            onChange={(e) => props.onPaletteChange(e.target.value)}
            placeholder="Paleta (opcional) — ex: tons terrosos"
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
          />
          <input
            type="text"
            value={props.lighting}
            onChange={(e) => props.onLightingChange(e.target.value)}
            placeholder="Iluminação (opcional) — ex: luz natural quente"
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm focus:border-neutral-500 focus:outline-none"
          />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-800">3. Imagens de referência</h2>
        <ReferenceImagesEditor
          references={props.referenceImages}
          onAdd={props.onAddReference}
          onReplaceImage={props.onReplaceReferenceImage}
          onUpdate={props.onUpdateReference}
          onRemove={props.onRemoveReference}
          maxReached={totalInputImages >= 14}
        />
      </section>

      <section className="flex flex-col gap-2 border-t border-neutral-200 pt-4">
        <h2 className="text-sm font-semibold text-neutral-800">4. Gerar</h2>
        <label className="flex items-center gap-2 text-xs text-neutral-600">
          <input
            type="checkbox"
            checked={props.draftMode}
            onChange={(e) => props.onDraftModeChange(e.target.checked)}
          />
          Modo rascunho (mais rápido, se configurado no servidor)
        </label>
        <button
          type="button"
          disabled={!props.canGenerate || props.isGenerating}
          onClick={props.onGenerate}
          className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {props.isGenerating ? "Gerando…" : "Gerar redesenho (2K)"}
        </button>
      </section>

      <section className="mt-auto flex flex-col gap-2 border-t border-neutral-200 pt-4">
        <h2 className="text-sm font-semibold text-neutral-800">Exportação</h2>
        <button
          type="button"
          disabled={!props.canExport}
          onClick={props.onOpenExport}
          className="w-full rounded-md border border-neutral-900 px-3 py-2 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-900 hover:text-white disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-400 disabled:hover:bg-transparent"
        >
          Renderizar em alta resolução
        </button>

        <button
          type="button"
          onClick={props.onLogout}
          className="w-full rounded-md px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
        >
          Sair da conta
        </button>
      </section>
    </aside>
  );
}
