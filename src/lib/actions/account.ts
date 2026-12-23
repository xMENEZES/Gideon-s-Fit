"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUPABASE_JWKS } from "@/lib/supabase/jwks";
import { isRecentLogin } from "@/lib/session-policy";

// Exclusão definitiva da PRÓPRIA conta. Só vale para a sessão logada, exige ter entrado há pouco
// (conferido aqui, no servidor, pelo token verificado: uma sessão esquecida aberta ou roubada não
// basta) e que a pessoa digite o e-mail da conta. Apagar o usuário de autenticação remove em cascata o perfil, os
// vínculos, os protocolos, as refeições, as cargas e os registros.
//
// Profissional com time: antes de apagar, os alunos do time são desvinculados e voltam a ser
// Usuários Padrão (a conta deles continua; só o que o profissional montou para eles é apagado,
// como em "Remover aluno").
export async function deleteMyAccount(confirmEmail: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Sua sessão expirou. Entre novamente." };

  const { data: claimsData } = await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS });
  if (!isRecentLogin(claimsData?.claims, Date.now()) || claimsData?.claims?.sub !== user.id) {
    return { needsReauth: true as const, error: "Por segurança, entre de novo para excluir a conta." };
  }

  if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
    return { error: "O e-mail digitado não confere com o da sua conta." };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) return { error: "Conta não encontrada." };
  if (profile.role === "admin") {
    return { error: "A conta de administrador não pode ser excluída nesta tela." };
  }

  if (profile.role === "trainer") {
    // Desvincula todos os alunos e os devolve a Usuário Padrão numa transação só (migração 0043).
    // Se a exclusão da conta falhar depois, o time já está desfeito por inteiro: dá para tentar de novo.
    const { error: detachError } = await admin.rpc("detach_team", { p_trainer_id: user.id });
    if (detachError) {
      console.error("excluir conta: falha ao desvincular o time", { code: detachError.code, message: detachError.message });
      return { error: "Não foi possível desvincular o seu time. Tente novamente." };
    }
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    // Vai para o log do servidor (Vercel), sem dados da pessoa: só o motivo, para achar a causa.
    console.error("excluir conta: falha ao apagar o usuário", { status: error.status, code: error.code, message: error.message });
    return { error: "Não foi possível excluir a conta. Tente novamente em instantes." };
  }

  // A sessão já não vale mais; isto só limpa os cookies deste navegador.
  try {
    await supabase.auth.signOut();
  } catch {
    // sem efeito: a conta já foi excluída
  }
  return { success: true };
}
