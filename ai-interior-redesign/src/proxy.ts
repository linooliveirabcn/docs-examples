import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Exige sessão válida para tudo, inclusive as rotas de API — é nelas que as
 * chaves pagas são gastas, então proteger apenas a página deixaria a porta
 * aberta para quem chamasse /api/generate diretamente.
 *
 * No Next.js 16 este arquivo se chama proxy.ts (antes middleware.ts).
 */

const PUBLIC_PATHS = new Set(["/login", "/api/login", "/api/logout"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value).catch(
    // Falha ao verificar (ex.: AUTH_SECRET ausente) nunca libera o acesso.
    () => null
  );
  if (session) return NextResponse.next();

  // APIs respondem 401 em JSON para o cliente exibir uma mensagem clara;
  // páginas redirecionam para a tela de login.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Sessão expirada ou inexistente. Faça login novamente para continuar." },
      { status: 401 }
    );
  }

  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Deixa passar apenas assets estáticos; todo o resto passa pela verificação.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
