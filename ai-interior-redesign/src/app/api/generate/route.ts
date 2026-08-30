import { NextRequest, NextResponse } from "next/server";
import { callGeminiImage } from "@/lib/gemini";

export const runtime = "nodejs";

interface GenerateRequestBody {
  images: { mimeType: string; base64: string }[];
  prompt: string;
  resolution?: "1K" | "2K" | "4K";
  draft?: boolean;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateRequestBody;
    const { images, prompt, resolution, draft } = body;

    if (!Array.isArray(images) || images.length === 0 || !prompt?.trim()) {
      return NextResponse.json(
        { error: "Parâmetros inválidos: são necessários 'images' (>=1) e 'prompt'." },
        { status: 400 }
      );
    }
    if (images.length > 14) {
      return NextResponse.json(
        { error: "O Gemini aceita no máximo 14 imagens de entrada." },
        { status: 400 }
      );
    }

    const result = await callGeminiImage({
      images,
      prompt,
      resolution: resolution || "2K",
      draft,
    });

    return NextResponse.json({ image: result.base64, mimeType: result.mimeType });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido ao gerar imagem.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
