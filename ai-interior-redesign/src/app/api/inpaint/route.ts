import { NextRequest, NextResponse } from "next/server";
import { callFluxFill } from "@/lib/flux";

export const runtime = "nodejs";
// 60s é o teto do plano gratuito da Vercel; planos pagos aceitam até 300.
// Ajuste FLUX_TIMEOUT_MS para caber com folga dentro deste limite (ver .env.example).
export const maxDuration = 60;

interface InpaintRequestBody {
  image: string;
  mask: string;
  prompt: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as InpaintRequestBody;
    const { image, mask, prompt } = body;

    if (!image || !mask) {
      return NextResponse.json(
        { error: "Parâmetros inválidos: são necessários 'image' e 'mask' em base64." },
        { status: 400 }
      );
    }

    const result = await callFluxFill({
      imageBase64: image,
      maskBase64: mask,
      prompt: prompt || "",
    });

    return NextResponse.json({ image: result.base64, mimeType: result.mimeType });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido na correção pontual.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
