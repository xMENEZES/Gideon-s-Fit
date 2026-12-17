import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SUPABASE_JWKS } from "@/lib/supabase/jwks";

// Código devolvido pelo banco quando a sessão do token já não existe (public.check_session, 0041).
const SESSION_EXPIRED_CODE = "session_expired";

// Valida o JWT localmente (sem ida à API de Auth quando o projeto usa chaves
// assimétricas) e é memoizado por requisição: layout e página compartilham o
// mesmo resultado em vez de repetir a verificação.
export const getSessionUserId = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS });
  return data?.claims?.sub ?? null;
});

export const getProfile = cache(async () => {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("role, full_name, onboarded, modules_chosen")
    .eq("id", userId)
    .single();
  // Sessão encerrada em outro lugar: o token ainda passa na conferência local (vale até 1 h), mas o
  // banco já o recusa (migração 0041). O middleware confirma e limpa a sessão deste aparelho.
  if (error?.code === SESSION_EXPIRED_CODE) redirect("/login?sessao=encerrada");
  return data;
});
