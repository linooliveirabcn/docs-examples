import "server-only";

export interface FluxFillOptions {
  prompt: string;
  imageBase64: string;
  maskBase64: string;
}

export interface FluxResult {
  base64: string;
  mimeType: string;
}

const POLL_INTERVAL_MS = 1000;

// Padrão de 120s (local / servidor próprio). Em hospedagem serverless o processo é
// morto pela plataforma antes disso, então reduza via FLUX_TIMEOUT_MS para o usuário
// receber uma mensagem clara em vez de uma queda seca — ex.: 55000 na Vercel gratuita.
function getTimeoutMs(): number {
  const parsed = Number(process.env.FLUX_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 120_000;
}

interface FluxPollResponse {
  status?: string;
  result?: { sample?: string };
}

export async function callFluxFill(opts: FluxFillOptions): Promise<FluxResult> {
  const apiKey = process.env.BFL_API_KEY;
  if (!apiKey) {
    throw new Error(
      "BFL_API_KEY não configurada no servidor. Defina a variável de ambiente e reinicie a aplicação."
    );
  }

  let submitResponse: Response;
  try {
    submitResponse = await fetch("https://api.bfl.ai/v1/flux-pro-1.0-fill", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-key": apiKey,
      },
      body: JSON.stringify({
        prompt: opts.prompt,
        image: opts.imageBase64,
        mask: opts.maskBase64,
        steps: 50,
        guidance: 30,
        output_format: "png",
        safety_tolerance: 2,
      }),
    });
  } catch {
    throw new Error("Falha de rede ao iniciar a correção com o Flux Fill.");
  }

  if (!submitResponse.ok) {
    const text = await submitResponse.text().catch(() => "");
    throw new Error(
      `Flux Fill falhou ao iniciar: ${submitResponse.status} ${submitResponse.statusText}. ${text.slice(0, 300)}`
    );
  }

  const submitJson = await submitResponse.json();
  const pollingUrl: string | undefined = submitJson?.polling_url;
  if (!pollingUrl) {
    throw new Error("O Flux Fill não retornou uma polling_url para acompanhar o resultado.");
  }

  const timeoutMs = getTimeoutMs();
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    let pollResponse: Response;
    try {
      pollResponse = await fetch(pollingUrl, { headers: { "x-key": apiKey } });
    } catch {
      continue;
    }
    if (!pollResponse.ok) continue;

    const pollJson: FluxPollResponse = await pollResponse.json().catch(() => ({}));
    const status = pollJson.status;

    if (status === "Ready") {
      const sampleUrl = pollJson.result?.sample;
      if (!sampleUrl) throw new Error("Flux Fill concluiu, mas não retornou a imagem resultante.");
      const imageResponse = await fetch(sampleUrl);
      if (!imageResponse.ok) throw new Error("Falha ao baixar a imagem resultante do Flux Fill.");
      const arrayBuffer = await imageResponse.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      return { base64, mimeType: "image/png" };
    }

    if (
      status === "Error" ||
      status === "Failed" ||
      status === "Content Moderated" ||
      status === "Request Moderated"
    ) {
      throw new Error(`Flux Fill retornou status "${status}".`);
    }
    // "Pending" / "Processing": continua fazendo polling.
  }

  throw new Error(
    `Tempo limite (${Math.round(timeoutMs / 1000)}s) excedido aguardando o resultado do Flux Fill. Tente novamente ou marque uma área menor.`
  );
}
