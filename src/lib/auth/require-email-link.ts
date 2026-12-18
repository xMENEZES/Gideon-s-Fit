import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SUPABASE_JWKS } from "@/lib/supabase/jwks";
import { cameFromRecentEmailLink } from "@/lib/session-policy";

// Barreira das telas /redefinir-senha e /definir-senha: só abrem para quem acabou de chegar por um
// link do e-mail (recuperação ou convite). Uma sessão comum (aparelho emprestado, sessão roubada)
// não usa a tela para trocar a senha. Sem sessão, a própria tela mostra "link inválido".
// Limite: quem tem o token ainda pode chamar o Supabase direto; o que protege aí é o
// "Secure password change" do painel. Veja docs/dev/senha-e-login.md.
export async function requireRecentEmailLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS });
  const claims = data?.claims;
  if (!claims?.sub) return;
  if (!cameFromRecentEmailLink(claims, Date.now())) redirect("/conta/configuracoes");
}
