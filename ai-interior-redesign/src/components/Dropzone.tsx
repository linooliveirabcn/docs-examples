"use client";

import { useCallback, useRef, useState } from "react";
import { ACCEPTED_MIME_TYPES } from "@/lib/imageUtils";

interface DropzoneProps {
  onFile: (file: File) => void;
  previewUrl?: string;
  label: string;
  hint?: string;
  compact?: boolean;
}

export default function Dropzone({ onFile, previewUrl, label, hint, compact }: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      onFile(files[0]);
    },
    [onFile]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed text-center transition-colors ${
        compact ? "p-3" : "p-6"
      } ${isDragging ? "border-neutral-500 bg-neutral-100" : "border-neutral-300 bg-neutral-50 hover:bg-neutral-100"}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES.join(",")}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Pré-visualização"
          className={`rounded object-contain ${compact ? "max-h-20" : "max-h-40"}`}
        />
      ) : (
        <>
          <span className="text-sm font-medium text-neutral-700">{label}</span>
          {hint && <span className="text-xs text-neutral-500">{hint}</span>}
        </>
      )}
    </div>
  );
}
