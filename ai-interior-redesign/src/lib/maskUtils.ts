"use client";

import { AnnotationShape } from "@/types";
import { loadImageElement } from "./imageUtils";

function pathFromShape(ctx: CanvasRenderingContext2D, shape: AnnotationShape) {
  ctx.beginPath();
  for (let i = 0; i < shape.points.length; i += 2) {
    const x = shape.points[i];
    const y = shape.points[i + 1];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/**
 * Rasteriza a marcação em uma máscara PNG preto-e-branco com exatamente as
 * dimensões da imagem original. Convenção Flux Fill: BRANCO = editar, PRETO = preservar.
 */
export function rasterizeMask(shape: AnnotationShape, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D não suportado neste navegador.");

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";

  if (shape.type === "brush") {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = shape.strokeWidth || 40;
    pathFromShape(ctx, shape);
    ctx.stroke();
  } else {
    pathFromShape(ctx, shape);
    ctx.closePath();
    ctx.fill();
  }

  return canvas.toDataURL("image/png");
}

/**
 * Desenha a imagem base com a área marcada destacada em vermelho semi-transparente,
 * usada para pedir ao Gemini que altere apenas aquela região (correção com referência).
 */
export async function rasterizeHighlightedImage(
  imageDataUrl: string,
  shape: AnnotationShape,
  width: number,
  height: number
): Promise<string> {
  const img = await loadImageElement(imageDataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D não suportado neste navegador.");

  ctx.drawImage(img, 0, 0, width, height);

  ctx.fillStyle = "rgba(220, 38, 38, 0.4)";
  ctx.strokeStyle = "rgba(220, 38, 38, 0.95)";
  ctx.lineWidth = Math.max(3, Math.round(Math.min(width, height) * 0.004));

  if (shape.type === "brush") {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = shape.strokeWidth || 40;
    pathFromShape(ctx, shape);
    ctx.strokeStyle = "rgba(220, 38, 38, 0.6)";
    ctx.stroke();
  } else {
    pathFromShape(ctx, shape);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(3, Math.round(Math.min(width, height) * 0.004));
    ctx.stroke();
  }

  return canvas.toDataURL("image/png");
}

export function shapeCentroid(shape: AnnotationShape): { x: number; y: number } {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i < shape.points.length; i += 2) {
    sx += shape.points[i];
    sy += shape.points[i + 1];
    n++;
  }
  if (n === 0) return { x: 0, y: 0 };
  return { x: sx / n, y: sy / n };
}
