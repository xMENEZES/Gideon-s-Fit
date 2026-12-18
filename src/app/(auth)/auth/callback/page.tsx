"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { chooseProfile } from "@/lib/actions/profile";
import { safeNextPath } from "@/lib/safe-next";
import { Card, CardContent } from "@/components/ui/card";

const LOGIN_FAILED_MESSAGE =
  "Não foi possível concluir o login. Abra o link no mesmo navegador em que fez o pedido, ou tente de novo.";

// Retorno do login com Google (PKCE): ?code=... é trocado pela sessão aqui, no navegador, e só
// funciona no navegador que iniciou o login (o verificador PKCE fica nele).
//
// Segurança (ALTO-02 da revisão de 18/12/2026):
//  - Tokens no fragmento (#access_token=...) NÃO são aceitos: qualquer pessoa poderia montar um
//    link com a sessão DELA e fazer a vítima usar a conta do atacante sem perceber. Os convites
//    passaram a usar /auth/confirm (token_hash), como a confirmação de cadastro e a recuperação.
//  - ?error_description= não é mostrado: o texto vem da URL e serviria para enganar a pessoa.
//  - ?next= só aceita caminho interno (safeNextPath).
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function finish() {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));

      const errorDescription =
        url.searchParams.get("error_description") ?? hash.get("error_description");
      if (errorDescription) {
        console.warn("[auth/callback] erro devolvido pelo Supabase:", errorDescription);
        setError(LOGIN_FAILED_MESSAGE);
        return;
      }

      const code = url.searchParams.get("code");
      if (!code) {
        // Sem ?code= não há login a concluir (inclusive links com tokens no fragmento).
        router.replace("/login");
        return;
      }

      const supabase = createClient();
      // O cliente do navegador já troca o ?code= sozinho ao inicializar (detectSessionInUrl) e
      // getSession() espera essa troca terminar. Trocar de novo falharia: o código é de uso único.
      // Só tentamos manualmente se a troca automática não tiver gerado sessão.
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setError(LOGIN_FAILED_MESSAGE);
          return;
        }
      }

      // Cadastro com Google: aplica o perfil escolhido antes de sair da página.
      // Falha silenciosa de propósito: se já havia perfil definido, segue normal.
      const perfil = url.searchParams.get("perfil");
      if (perfil === "trainer" || perfil === "standard") {
        await chooseProfile(perfil);
      }

      window.location.href = safeNextPath(url.searchParams.get("next"), window.location.origin) ?? "/";
    }

    finish();
  }, [router]);

  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">
        {error ?? "Entrando..."}
      </CardContent>
    </Card>
  );
}
