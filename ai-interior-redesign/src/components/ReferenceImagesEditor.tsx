"use client";

import { ReferenceImageInput } from "@/types";
import Dropzone from "./Dropzone";

interface ReferenceImagesEditorProps {
  references: ReferenceImageInput[];
  onAdd: (file: File) => void;
  onReplaceImage: (id: string, file: File) => void;
  onUpdate: (id: string, patch: Partial<ReferenceImageInput>) => void;
  onRemove: (id: string) => void;
  maxReached: boolean;
}

export default function ReferenceImagesEditor({
  references,
  onAdd,
  onReplaceImage,
  onUpdate,
  onRemove,
  maxReached,
}: ReferenceImagesEditorProps) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold text-neutral-800">Imagens de referência</h3>
        <p className="text-xs text-neutral-500">Elementos a inserir na cena (arte, móveis, texturas…).</p>
      </div>

      <div className="flex flex-col gap-3">
        {references.map((ref, idx) => (
          <div key={ref.id} className="flex gap-2 rounded-md border border-neutral-200 bg-white p-2">
            <div className="w-16 shrink-0">
              <Dropzone
                compact
                label="Imagem"
                onFile={(file) => onReplaceImage(ref.id, file)}
                previewUrl={ref.dataUrl}
              />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Imagem {idx + 2}</span>
                <button
                  type="button"
                  onClick={() => onRemove(ref.id)}
                  className="text-xs text-neutral-400 hover:text-red-600"
                >
                  remover
                </button>
              </div>
              <input
                type="text"
                value={ref.label}
                onChange={(e) => onUpdate(ref.id, { label: e.target.value })}
                placeholder='Rótulo curto — ex: "arte do quadro"'
                className="w-full rounded border border-neutral-300 px-2 py-1 text-sm focus:border-neutral-500 focus:outline-none"
              />
              <textarea
                value={ref.placement}
                onChange={(e) => onUpdate(ref.id, { placement: e.target.value })}
                placeholder='Onde aplicar — ex: "substituir a arte dentro do quadro da parede do fundo, mantendo a moldura"'
                rows={2}
                className="w-full resize-none rounded border border-neutral-300 px-2 py-1 text-sm focus:border-neutral-500 focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>

      {!maxReached ? (
        <Dropzone
          label="Adicionar imagem de referência"
          hint="JPG, PNG ou WEBP"
          onFile={onAdd}
        />
      ) : (
        <p className="text-xs text-neutral-400">Limite de imagens de entrada atingido (14 no total).</p>
      )}
    </div>
  );
}
