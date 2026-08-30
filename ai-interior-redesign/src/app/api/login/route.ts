import { NextRequest, NextResponse } from "next/server";
import {
  AuthConfigError,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  createSessionToken,
  verifyCredentials,
} from "@/lib/auth";

export const runtime = "nodejs";

interface LoginBody {
  username?: string;
  password?: string;
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = (await req.json()) as LoginBody;

    if (!username?.trim() || !password) {
      return NextResponse.json({ error: "Informe usuário e senha." }, { status: 400 });
    }

    const authenticated = verifyCredentials(username, password);

    // Atraso pequeno em toda falha, para encarecer tentativas automatizadas de
    // adivinhar a senha. Não substitui um limitador de taxa de verdade.
    if (!authenticated) {
      await new Promise((r) => setTimeout(r, 600));
      return NextResponse.json({ error: "Usuário ou senha incorretos." }, { status: 401 });
    }

    const token = await createSessionToken(authenticated);
    const response = NextResponse.json({ ok: true, username: authenticated });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true, // inacessível ao JavaScript da página
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    return response;
  } catch (err) {
    if (err instanceof AuthConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json({ error: "Não foi possível processar o login." }, { status: 500 });
  }
}
