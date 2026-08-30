"use client";

/** Lançado quando o servidor recusa a requisição por falta de sessão válida. */
export class SessionExpiredError extends Error {
  constructor() {
    super("Sua sessão expirou. Faça login novamente para continuar.");
    this.name = "SessionExpiredError";
  }
}

/**
 * POST JSON com retry automático (até 2 tentativas extras) apenas em falhas de rede
 * (fetch rejeitado). Erros de aplicação (status HTTP != 2xx) não são reexecutados —
 * a mensagem legível vinda da API é propagada imediatamente.
 */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) {
        throw new Error("Falha de rede ao contatar o servidor. Verifique sua conexão e tente novamente.");
      }
      await new Promise((r) => setTimeout(r, attempt * 600));
      continue;
    }

    // Sessão expirada no meio do uso. Quem chama decide como navegar — uma lib
    // de rede não deve mexer na navegação.
    if (response.status === 401) {
      throw new SessionExpiredError();
    }

    if (!response.ok) {
      let message = `Erro ${response.status} ao chamar ${url}.`;
      try {
        const data = await response.json();
        if (data?.error) message = data.error;
      } catch {
        // resposta sem corpo JSON, mantém mensagem padrão
      }
      throw new Error(message);
    }

    return (await response.json()) as T;
  }

  throw lastError instanceof Error ? lastError : new Error("Erro desconhecido de rede.");
}
