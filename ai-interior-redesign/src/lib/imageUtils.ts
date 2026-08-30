"use client";

// O Gemini aceita até 7MB por imagem, mas hospedagens serverless limitam o tamanho
// do corpo da requisição (4,5MB na Vercel) — e o base64 infla a imagem em ~33%.
// Defina NEXT_PUBLIC_MAX_UPLOAD_MB=3 nesses ambientes para redimensionar antes do envio.
const configuredMaxMb = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB);
export const MAX_UPLOAD_BYTES =
  (Number.isFinite(configuredMaxMb) && configuredMaxMb > 0 ? configuredMaxMb : 7) * 1024 * 1024;
export const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

export interface LoadedImage {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export function isAcceptedImageFile(file: File): boolean {
  return ACCEPTED_MIME_TYPES.includes(file.type);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível decodificar a imagem."));
    img.src = dataUrl;
  });
}

export function dataUrlToBase64(dataUrl: string): { mimeType: string; base64: string } {
  const match = /^data:([^;]+);base64,([\s\S]*)$/.exec(dataUrl);
  if (!match) throw new Error("Formato de data URL inválido.");
  return { mimeType: match[1], base64: match[2] };
}

function canvasToDataUrl(
  img: CanvasImageSource,
  width: number,
  height: number,
  mimeType: string,
  quality?: number
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D não suportado neste navegador.");
  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL(mimeType, quality);
}

function estimateBytesFromDataUrl(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Carrega e valida um arquivo de imagem. Se o arquivo exceder MAX_UPLOAD_BYTES,
 * redimensiona/recomprime no cliente (mantendo aspecto) até ficar abaixo do limite.
 */
export async function prepareImageFile(file: File): Promise<LoadedImage> {
  if (!isAcceptedImageFile(file)) {
    throw new Error("Arquivo inválido: envie uma imagem JPG, PNG ou WEBP.");
  }

  const originalDataUrl = await fileToDataUrl(file);
  const img = await loadImageElement(originalDataUrl);
  const outMime = file.type === "image/png" ? "image/png" : "image/jpeg";

  if (file.size <= MAX_UPLOAD_BYTES) {
    return {
      dataUrl: originalDataUrl,
      mimeType: file.type,
      width: img.naturalWidth,
      height: img.naturalHeight,
      sizeBytes: file.size,
    };
  }

  let scale = Math.sqrt(MAX_UPLOAD_BYTES / file.size);
  let quality = 0.9;
  let dataUrl = originalDataUrl;
  let width = img.naturalWidth;
  let height = img.naturalHeight;

  for (let attempt = 0; attempt < 8; attempt++) {
    width = Math.max(1, Math.round(img.naturalWidth * scale));
    height = Math.max(1, Math.round(img.naturalHeight * scale));
    dataUrl = canvasToDataUrl(img, width, height, outMime, outMime === "image/jpeg" ? quality : undefined);
    const bytes = estimateBytesFromDataUrl(dataUrl);
    if (bytes <= MAX_UPLOAD_BYTES) {
      return { dataUrl, mimeType: outMime, width, height, sizeBytes: bytes };
    }
    if (outMime === "image/jpeg" && quality > 0.5) {
      quality -= 0.1;
    } else {
      scale *= 0.85;
    }
  }

  return {
    dataUrl,
    mimeType: outMime,
    width,
    height,
    sizeBytes: estimateBytesFromDataUrl(dataUrl),
  };
}

export async function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  const img = await loadImageElement(dataUrl);
  return { width: img.naturalWidth, height: img.naturalHeight };
}
