import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

export const runtime = "nodejs";

interface ExportRequestBody {
  imageBase64: string;
  format: "png" | "jpeg";
  widthCm: number;
  dpi: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ExportRequestBody;
    const { imageBase64, format, widthCm, dpi } = body;

    if (!imageBase64 || !widthCm || !dpi || (format !== "png" && format !== "jpeg")) {
      return NextResponse.json(
        { error: "Parâmetros de exportação incompletos ou inválidos." },
        { status: 400 }
      );
    }
    if (widthCm <= 0 || dpi <= 0) {
      return NextResponse.json(
        { error: "Largura (cm) e DPI devem ser maiores que zero." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(imageBase64, "base64");
    const inputMeta = await sharp(inputBuffer).metadata();
    const srcWidth = inputMeta.width;
    const srcHeight = inputMeta.height;
    if (!srcWidth || !srcHeight) {
      return NextResponse.json({ error: "Não foi possível ler as dimensões da imagem." }, { status: 400 });
    }

    const targetWidthPx = Math.max(1, Math.round((widthCm / 2.54) * dpi));
    const targetHeightPx = Math.max(1, Math.round(targetWidthPx * (srcHeight / srcWidth)));

    const pipeline = sharp(inputBuffer)
      .resize(targetWidthPx, targetHeightPx, { fit: "fill" })
      .toColorspace("srgb")
      .withMetadata({ density: Math.round(dpi) });

    const outputBuffer =
      format === "jpeg" ? await pipeline.jpeg({ quality: 95 }).toBuffer() : await pipeline.png().toBuffer();

    const outputMeta = await sharp(outputBuffer).metadata();

    return NextResponse.json({
      image: outputBuffer.toString("base64"),
      mimeType: format === "jpeg" ? "image/jpeg" : "image/png",
      widthPx: outputMeta.width ?? targetWidthPx,
      heightPx: outputMeta.height ?? targetHeightPx,
      dpi: outputMeta.density ?? Math.round(dpi),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido ao exportar imagem.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
