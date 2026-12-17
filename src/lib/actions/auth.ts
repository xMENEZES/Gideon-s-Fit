"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HOME_HINT_COOKIE } from "@/lib/auth/roles";
import { ACTIVITY_COOKIE } from "@/lib/session-policy";

// "Sair": encerra só a sessão deste aparelho (no servidor também; o token dela deixa de valer no
// banco na hora, veja a migração 0041). Os outros aparelhos continuam conectados.
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await clearAppCookies();
  redirect("/login");
}

// "Sair de todos os aparelhos" (Perfil > Informações da Conta): encerra todas as sessões da conta,
// inclusive esta. Útil para celular perdido ou computador emprestado.
export async function signOutEverywhere() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) {
    // Sem resposta do servidor não dá para garantir que os outros aparelhos saíram; sai só daqui.
    await supabase.auth.signOut({ scope: "local" });
  }
  await clearAppCookies();
  redirect(error ? "/login" : "/login?sessao=todas");
}

// "Entrar de novo" do cartão Chaves de acesso: criar uma chave exige login recente. Sai só deste
// aparelho e volta ao login com o aviso.
export async function signOutForPasskey() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await clearAppCookies();
  redirect("/login?sessao=chave");
}

async function clearAppCookies() {
  const store = await cookies();
  store.delete(HOME_HINT_COOKIE);
  store.delete(ACTIVITY_COOKIE);
}
