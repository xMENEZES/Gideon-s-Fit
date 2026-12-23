"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  disablePushOnThisDevice,
  enablePushOnThisDevice,
  readPushState,
  type PushState,
} from "@/lib/push-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const TEXT: Record<PushState, string> = {
  on: "O aviso está ativado neste aparelho. Você recebe uma notificação ao fim do descanso, mesmo com a tela bloqueada.",
  ask: "O aviso está desativado neste aparelho.",
  blocked:
    "As notificações do Gideon's estão bloqueadas neste aparelho. Para ativar, libere-as nas configurações do aparelho (ou do navegador) e volte aqui.",
  unsupported:
    "Este navegador não oferece notificações. No iPhone, adicione o Gideon's à tela inicial para ativá-las.",
};

// Liga e desliga o aviso do fim do descanso neste aparelho (em "Configurações" > "Conta e segurança").
export function PushSettingsCard() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void readPushState().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    const result = await enablePushOnThisDevice();
    setBusy(false);
    if (result.ok) {
      setState("on");
      toast.success("Aviso ativado neste aparelho.");
    } else if (result.reason === "denied") {
      setState("blocked");
    } else {
      toast.error(result.message ?? "Não foi possível ativar o aviso neste aparelho.");
    }
  }

  async function disable() {
    setBusy(true);
    await disablePushOnThisDevice();
    setBusy(false);
    setState("ask");
    toast.success("Aviso desativado neste aparelho.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aviso do fim do descanso</CardTitle>
        <CardDescription>
          Receba uma notificação quando o cronômetro de descanso zerar, mesmo com o celular bloqueado entre
          as séries. A configuração vale só para este aparelho.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {state === null ? (
          <p className="text-sm text-muted-foreground">Verificando...</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{TEXT[state]}</p>
            {state === "ask" && (
              <Button type="button" className="w-fit" onClick={() => void enable()} disabled={busy}>
                {busy ? "Ativando..." : "Ativar neste aparelho"}
              </Button>
            )}
            {state === "on" && (
              <Button type="button" variant="outline" className="w-fit" onClick={() => void disable()} disabled={busy}>
                {busy ? "Desativando..." : "Desativar neste aparelho"}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
