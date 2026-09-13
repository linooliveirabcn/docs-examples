import { ReferenceImageInput } from "@/types";

const GEOMETRY_GUARD =
  "Mantenha inalterados a geometria do ambiente, o ponto de fuga e a iluminação.";

export interface GenerationPromptInput {
  instructions: string;
  style?: string;
  palette?: string;
  lighting?: string;
  referenceImages: ReferenceImageInput[];
}

/**
 * Monta o prompt da Etapa 4 (geração/edição global), numerando as imagens
 * na mesma ordem em que serão enviadas ao Gemini: Imagem 1 = cena base,
 * Imagem 2..N = referências.
 */
export function buildGenerationPrompt(input: GenerationPromptInput): string {
  const parts: string[] = [];
  parts.push("Imagem 1 é a cena base.");

  input.referenceImages.forEach((ref, idx) => {
    const n = idx + 2;
    const label = ref.label.trim() || `referência ${idx + 1}`;
    const placement = ref.placement.trim();
    parts.push(
      `Imagem ${n} é ${label}${placement ? `: ${placement}` : "."}`.replace(/:\s*$/, ".")
    );
  });

  const instructions = input.instructions.trim();
  if (instructions) parts.push(instructions);
  if (input.style?.trim()) parts.push(`Estilo desejado: ${input.style.trim()}.`);
  if (input.palette?.trim()) parts.push(`Paleta de cores: ${input.palette.trim()}.`);
  if (input.lighting?.trim()) parts.push(`Iluminação: ${input.lighting.trim()}.`);

  parts.push("Preserve todo o resto da imagem sem alteração.");
  parts.push(GEOMETRY_GUARD);

  return parts.join(" ");
}

/** Prompt para correção pontual via Flux Fill (só texto, sem imagem de referência). */
export function buildFluxCorrectionPrompt(userPrompt: string): string {
  const trimmed = userPrompt.trim();
  return trimmed || "Ajuste a área marcada de forma coerente com o restante da cena.";
}

/**
 * Prompt para correção pontual via Gemini quando o usuário anexa uma imagem de
 * referência (o Flux Fill não aceita referência, só texto). Imagem 1 é a cena
 * atual com a área marcada destacada; Imagem 2 é a referência.
 */
export function buildGeminiCorrectionPrompt(userPrompt: string): string {
  const trimmed = userPrompt.trim();
  return [
    "Imagem 1 é a cena atual, com a área a ajustar destacada por um contorno vermelho semi-transparente.",
    "Imagem 2 é uma imagem de referência para essa área.",
    trimmed
      ? `Ajuste: ${trimmed}`
      : "Use a Imagem 2 como referência para alterar a área destacada.",
    "Altere apenas a região destacada em vermelho na Imagem 1, preservando todo o resto da imagem sem alteração.",
    GEOMETRY_GUARD,
  ].join(" ");
}

/** Prompt para a renderização final em alta resolução (Exportação). */
export const HIGH_RES_REPRODUCTION_PROMPT =
  "Reproduza esta imagem em alta resolução, sem alterar nenhum elemento, cor ou composição.";
