"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HOME_HINT_COOKIE } from "@/lib/auth/roles";
import { getSessionUserId } from "@/lib/auth/session";
import { revokeAllPasskeys } from "@/lib/auth/passkeys-server";
import { ACTIVITY_COOKIE } from "@/lib/session-policy";

// "Sair": encerra só a sessão deste aparelho (no servidor também; o token dela deixa de valer no
// banco na hora, veja a migração 0041). Os outros aparelhos continuam conectados.
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await clearAppCookies();
  redirect("/login");
}

// "Sair de todos os aparelhos" (Configurações > Conta e segurança): encerra todas as sessões da conta,
// inclusive esta, e remove todas as chaves de acesso. Útil para celular perdido ou computador
// emprestado: quem tiver criado uma chave com a sessão alheia deixa de conseguir entrar.
export async function signOutEverywhere() {
  const userId = await getSessionUserId();
  if (userId) await revokeAllPasskeys(userId);

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) {
    // Sem resposta do servidor não dá para garantir que os outros aparelhos saíram; sai só daqui.
    await supabase.auth.signOut({ scope: "local" });
  }
  await clearAppCookies();
  redirect(error ? "/login" : "/login?sessao=todas");
}

// Chamada pelas telas /redefinir-senha e /definir-senha logo depois de gravar a senha nova:
// remove todas as chaves de acesso e encerra as sessões dos outros aparelhos (esta continua).
// Quem redefine a senha por suspeita de invasão tira o acesso de quem pegou a sessão.
export async function afterPasswordChanged() {
  const userId = await getSessionUserId();
  if (!userId) return { error: "Sua sessão expirou. Entre novamente." };
  const revoked = await revokeAllPasskeys(userId);
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "others" });
  return { revokedPasskeys: revoked };
}

// "Entrar de novo" do cartão Chaves de acesso: criar uma chave exige login recente. Sai só deste
// aparelho e volta ao login com o aviso.
export async function signOutForPasskey() {
  await signOutForReauth("chave");
}

// "Entrar de novo" da exclusão de conta: excluir exige login recente.
export async function signOutForAccountDeletion() {
  await signOutForReauth("excluir");
}

async function signOutForReauth(reason: "chave" | "excluir") {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await clearAppCookies();
  redirect(`/login?sessao=${reason}`);
}

async function clearAppCookies() {
  const store = await cookies();
  store.delete(HOME_HINT_COOKIE);
  store.delete(ACTIVITY_COOKIE);
}
