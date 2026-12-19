import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/types/database.types";
import { HOME_BY_KEY, HOME_HINT_COOKIE, ONBOARDING_PATH, homeKeyOf, roleHome } from "@/lib/auth/roles";
import { SUPABASE_JWKS } from "@/lib/supabase/jwks";
import { MODULES_PATH, needsModuleChoice } from "@/lib/modules";
import { SESSION_COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";
import { touchSessionActivity } from "@/lib/supabase/session-activity";
import {
  ACTIVITY_COOKIE,
  ACTIVITY_COOKIE_MAX_AGE,
  activityValue,
  parseActivity,
  sessionStartedAt,
  sessionVerdict,
  shouldTouchActivity,
  type SessionEndReason,
} from "@/lib/session-policy";

const TRAINER_HOME = "/dashboard";
const STUDENT_HOME = "/aluno";
const STANDARD_HOME = "/meu-plano";
const ADMIN_HOME = "/admin";
const ACCOUNT_PATH = "/conta";
const PUBLIC_PATHS = ["/login", "/cadastro", "/esqueci-senha", "/auth/callback", "/auth/confirm"];
// /definir-senha fica de fora de propósito: quem clica no link de convite já
// chega autenticado (sessão criada antes de definir a senha), então não pode
// ser tratada como "página pública" — senão o redirect abaixo manda a pessoa
// direto pra home do papel dela antes de completar o cadastro.

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: claimsData } = await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS });
  const userId = claimsData?.claims?.sub;
  const { pathname } = request.nextUrl;
  const isPublicPath = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  if (!userId) {
    if (
      pathname.startsWith(TRAINER_HOME) ||
      pathname.startsWith(STUDENT_HOME) ||
      pathname.startsWith(STANDARD_HOME) ||
      pathname.startsWith(ADMIN_HOME) ||
      pathname === ACCOUNT_PATH ||
      pathname.startsWith(`${ACCOUNT_PATH}/`)
    ) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return supabaseResponse;
  }

  // Encerra a sessão neste aparelho e volta ao login com o motivo. Os cookies da sessão são apagados
  // aqui mesmo se o Supabase não responder, para não haver redirecionamento em círculo.
  const endSession = async (reason: SessionEndReason) => {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    const response = redirectTo(`/login?sessao=${reason}`, request, supabaseResponse);
    for (const { name } of request.cookies.getAll()) {
      if (name.startsWith("sb-") || name === HOME_HINT_COOKIE || name === ACTIVITY_COOKIE) {
        response.cookies.set(name, "", { path: "/", maxAge: 0 });
      }
    }
    return response;
  };

  // Sessão encerrada em outro lugar ("Sair de todos os aparelhos", troca de senha): o banco recusa o
  // token e a página manda para cá. Confirma com o Supabase antes de sair, para que um link com esse
  // parâmetro não derrube uma sessão válida.
  if (pathname === "/login" && request.nextUrl.searchParams.get("sessao") === "encerrada") {
    const { error } = await supabase.auth.getUser();
    if (error) return endSession("encerrada");
  }

  // Tempo máximo de sessão e inatividade (src/lib/session-policy.ts).
  const now = Date.now();
  const lastActivity = parseActivity(request.cookies.get(ACTIVITY_COOKIE)?.value, userId);
  const verdict = sessionVerdict({ startedAt: sessionStartedAt(claimsData?.claims), lastActivity, now });
  if (verdict !== "ok") return endSession(verdict);
  const touch = shouldTouchActivity(lastActivity, now);
  // Junto com o cookie, registra o uso no servidor (0043). Se o banco diz que a sessão ficou mais de
  // 30 dias parada, encerra mesmo que o cookie tenha sido apagado ou trocado.
  const sessionId = claimsData?.claims?.session_id;
  if (touch && typeof sessionId === "string" && sessionId) {
    const activity = await touchSessionActivity(sessionId, userId);
    if (activity === "inactive") return endSession("inativa");
  }
  const finish = (response: NextResponse) => {
    if (touch) {
      response.cookies.set(ACTIVITY_COOKIE, activityValue(userId, now), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: ACTIVITY_COOKIE_MAX_AGE,
      });
    }
    return response;
  };

  // Só precisa do papel para decidir a home de quem cai na raiz ou numa página
  // pública. As áreas protegidas validam o papel nos próprios layouts (e
  // redirecionam), então não gastamos uma consulta ao banco em cada navegação.
  const isAuthReturn = pathname.startsWith("/auth/");
  const needsHome = pathname === "/" || (isPublicPath && !isAuthReturn);
  if (!needsHome) return finish(supabaseResponse);

  // Dica da home já descoberta (cookie): evita a ida ao banco no momento da abertura do app.
  // É só uma dica de navegação, sem valor de segurança: os layouts de cada área validam o papel.
  const hinted = readHomeHint(request.cookies.get(HOME_HINT_COOKIE)?.value, userId);
  if (hinted) {
    // Na abertura do app (raiz) mostra a tela estática de abertura, que responde na hora mesmo com
    // o servidor frio, e ela leva à home. Nas páginas públicas (login etc.) segue o redirect direto.
    const key = pathname === "/" ? homeKeyOf(hinted) : null;
    return finish(
      key ? rewriteTo(`/abrindo/${key}`, request, supabaseResponse) : redirectTo(hinted, request, supabaseResponse)
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, onboarded, modules_chosen")
    .eq("id", userId)
    .single();

  const home =
    profile?.onboarded === false
      ? ONBOARDING_PATH
      : needsModuleChoice(profile)
        ? MODULES_PATH
        : roleHome(profile?.role);
  const response = redirectTo(home, request, supabaseResponse);
  // Só guarda a home definitiva; o primeiro acesso (perfil ou telas ainda não escolhidos) é consultado de novo.
  if (profile && home !== ONBOARDING_PATH && home !== MODULES_PATH) {
    response.cookies.set(HOME_HINT_COOKIE, `${userId}|${home}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: HOME_HINT_MAX_AGE,
    });
  }
  return finish(response);
}

const HOME_HINT_MAX_AGE = 60 * 60 * 24 * 30;
const KNOWN_HOMES = new Set<string>(Object.values(HOME_BY_KEY));

// O cookie guarda "<id do usuário>|<home>": vale só para o mesmo usuário e para homes conhecidas.
function readHomeHint(value: string | undefined, userId: string): string | null {
  if (!value) return null;
  const [owner, home] = value.split("|");
  return owner === userId && KNOWN_HOMES.has(home) ? home : null;
}

// Serve outra página no mesmo endereço, levando junto os cookies da sessão renovada.
function rewriteTo(path: string, request: NextRequest, session: NextResponse) {
  const response = NextResponse.rewrite(new URL(path, request.url), { request });
  session.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

// Redireciona levando junto os cookies da sessão renovada pelo Supabase (um redirect novo
// perderia o refresh e a próxima requisição renovaria a sessão de novo).
function redirectTo(path: string, request: NextRequest, session: NextResponse) {
  const response = NextResponse.redirect(new URL(path, request.url));
  session.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}
