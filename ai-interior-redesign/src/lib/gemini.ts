import "server-only";

export interface GeminiImagePart {
  mimeType: string;
  base64: string;
}

export interface GeminiCallOptions {
  images: GeminiImagePart[];
  prompt: string;
  resolution: "1K" | "2K" | "4K";
  draft?: boolean;
}

export interface GeminiResult {
  base64: string;
  mimeType: string;
}

const DEFAULT_MODEL = "gemini-3-pro-image-preview";

function resolveModel(draft?: boolean): string {
  if (draft && process.env.GEMINI_DRAFT_MODEL) {
    return process.env.GEMINI_DRAFT_MODEL;
  }
  return process.env.GEMINI_MODEL || DEFAULT_MODEL;
}

type GeminiPart = {
  text?: string;
  inline_data?: { mime_type?: string; data?: string };
  inlineData?: { mimeType?: string; data?: string };
};

export async function callGeminiImage(opts: GeminiCallOptions): Promise<GeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY não configurada no servidor. Defina a variável de ambiente e reinicie a aplicação."
    );
  }
  if (!opts.images.length) {
    throw new Error("É necessário ao menos uma imagem de entrada para chamar o Gemini.");
  }
  if (opts.images.length > 14) {
    throw new Error("O Gemini aceita no máximo 14 imagens de entrada.");
  }

  const model = resolveModel(opts.draft);

  const parts: GeminiPart[] = [
    ...opts.images.map((img) => ({
      inline_data: { mime_type: img.mimeType, data: img.base64 },
    })),
    { text: opts.prompt },
  ];

  const requestBody = {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["IMAGE"],
      imageConfig: { imageSize: opts.resolution },
    },
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(requestBody),
    });
  } catch {
    throw new Error("Falha de rede ao contatar a API do Gemini.");
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Gemini (${model}) retornou erro ${response.status} ${response.statusText}. ${text.slice(0, 400)}`
    );
  }

  const json = await response.json();
  const candidateParts: GeminiPart[] | undefined = json?.candidates?.[0]?.content?.parts;

  const imagePart = candidateParts?.find((p) => p.inline_data?.data || p.inlineData?.data);
  const inline = imagePart?.inline_data ?? imagePart?.inlineData;
  const data = inline && "data" in inline ? inline.data : undefined;

  if (!data) {
    const finishReason = json?.candidates?.[0]?.finishReason;
    const textPart = candidateParts?.find((p) => p.text)?.text;
    throw new Error(
      `O Gemini não retornou uma imagem${finishReason ? ` (motivo: ${finishReason})` : ""}. ${
        textPart ? `Resposta do modelo: ${textPart.slice(0, 300)}` : "Tente reformular o prompt."
      }`
    );
  }

  const mimeType =
    (inline as { mime_type?: string; mimeType?: string }).mime_type ||
    (inline as { mime_type?: string; mimeType?: string }).mimeType ||
    "image/png";

  return { base64: data, mimeType };
}
