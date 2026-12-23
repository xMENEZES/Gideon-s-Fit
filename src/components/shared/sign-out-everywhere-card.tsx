"use client";

import { useFormStatus } from "react-dom";
import { MonitorSmartphone } from "lucide-react";
import { signOutEverywhere } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Configurações > Conta e segurança: encerra a sessão em todos os aparelhos (inclusive este).
export function SignOutEverywhereCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aparelhos conectados</CardTitle>
        <CardDescription>
          Perdeu o celular ou entrou num computador que não é seu? Saia de todos os aparelhos de uma vez. Isso
          inclui este aparelho, e será preciso entrar novamente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          action={signOutEverywhere}
          onSubmit={(event) => {
            if (!window.confirm("Sair de todos os aparelhos, inclusive deste?")) event.preventDefault();
          }}
        >
          <SubmitButton />
        </form>
      </CardContent>
    </Card>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending}>
      <MonitorSmartphone />
      {pending ? "Saindo..." : "Sair de todos os aparelhos"}
    </Button>
  );
}
