import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Remove TODAS as chaves de acesso da conta (API de administração do Supabase). Roda quando a
// pessoa reage a um acesso indevido: "Sair de todos os aparelhos" e troca ou redefinição de senha.
// Sem isso, quem tivesse pegado uma sessão e criado a própria chave continuaria entrando depois da
// troca de senha (ALTO-01 da revisão de 18/12/2026). Veja docs/dev/chave-de-acesso.md.
// Devolve quantas chaves foram removidas, ou null se não deu para listar/remover todas.
export async function revokeAllPasskeys(userId: string): Promise<number | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.passkey.listPasskeys({ userId });
  if (error) {
    console.error("[passkeys] falha ao listar para revogar", error.message);
    return null;
  }
  const passkeys = data ?? [];
  let failed = false;
  for (const passkey of passkeys) {
    const { error: deleteError } = await admin.auth.admin.passkey.deletePasskey({
      userId,
      passkeyId: passkey.id,
    });
    if (deleteError) {
      failed = true;
      console.error("[passkeys] falha ao remover", deleteError.message);
    }
  }
  return failed ? null : passkeys.length;
}
