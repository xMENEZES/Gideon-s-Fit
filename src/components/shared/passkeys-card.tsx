"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Fingerprint, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { signOutForPasskey } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PASSKEY_RECENT_LOGIN_MINUTES,
  deviceLabel,
  isGenericPasskeyName,
  isRecentLogin,
  passkeyErrorMessage,
  passkeySupported,
} from "@/lib/passkey";

type Passkey = { id: string; friendly_name?: string; created_at: string; last_used_at?: string };

const noSubscription = () => () => {};
const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const formatDate = (iso?: string) => (iso ? dateFormat.format(new Date(iso)) : null);

// Configurações > Conta e segurança: criar, ver e remover chaves de acesso (entrar com o desbloqueio
// do aparelho; o método, como digital, rosto ou PIN, é o que o aparelho aceitar). Criar exige login recente (src/lib/passkey.ts). Veja
// docs/dev/chave-de-acesso.md.
export function PasskeysCard() {
  const supported = useSyncExternalStore(noSubscription, passkeySupported, () => false);
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await createClient().auth.passkey.list();
    setLoadError(!!error);
    setPasskeys(error ? [] : (data ?? []));
  }, []);

  useEffect(() => {
    // Carrega a lista ao abrir a tela; o estado muda quando a resposta chega.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function handleCreate() {
    setBusy("create");
    const supabase = createClient();
    const { data: claims } = await supabase.auth.getClaims();
    if (!isRecentLogin(claims?.claims, Date.now())) {
      setNeedsReauth(true);
      setBusy(null);
      return;
    }
    const { data, error } = await supabase.auth.registerPasskey();
    if (error) {
      setBusy(null);
      const message = passkeyErrorMessage(error);
      if (message) toast.error(message);
      return;
    }
    if (data && isGenericPasskeyName(data.friendly_name)) {
      await supabase.auth.passkey.update({ passkeyId: data.id, friendlyName: deviceLabel(navigator.userAgent) });
    }
    toast.success("Chave de acesso criada. Na próxima vez, use \"Entrar com chave de acesso\".");
    await load();
    setBusy(null);
  }

  async function handleRemove(passkey: Passkey) {
    const name = passkey.friendly_name ?? "esta chave";
    if (!window.confirm(`Excluir a chave de acesso "${name}"? Ela deixará de funcionar para entrar na sua conta.`)) return;
    setBusy(passkey.id);
    const { error } = await createClient().auth.passkey.delete({ passkeyId: passkey.id });
    if (error) {
      toast.error("Não foi possível excluir a chave. Tente novamente.");
    } else {
      toast.success("Chave de acesso excluída. Se quiser, apague-a também do gerenciador de senhas do aparelho.");
      await load();
    }
    setBusy(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chaves de acesso</CardTitle>
        <CardDescription>
          Entre com o mesmo desbloqueio do seu aparelho, sem digitar senha. Esse desbloqueio não sai do aparelho.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {passkeys === null ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : loadError ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar as suas chaves agora.</p>
        ) : passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma chave de acesso criada.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                <KeyRound className="size-5 shrink-0 text-primary-ink" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{passkey.friendly_name ?? "Chave de acesso"}</p>
                  <p className="text-xs text-muted-foreground">
                    Criada em {formatDate(passkey.created_at)}
                    {passkey.last_used_at && ` · último uso em ${formatDate(passkey.last_used_at)}`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Excluir ${passkey.friendly_name ?? "chave de acesso"}`}
                  disabled={busy !== null}
                  onClick={() => handleRemove(passkey)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {needsReauth ? (
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p>
              Por segurança, criar uma chave de acesso exige ter entrado nos últimos {PASSKEY_RECENT_LOGIN_MINUTES}{" "}
              minutos. Entre de novo e volte aqui.
            </p>
            <form action={signOutForPasskey}>
              <Button type="submit" variant="outline" size="sm">
                Entrar de novo
              </Button>
            </form>
          </div>
        ) : supported ? (
          <div>
            <Button type="button" variant="outline" disabled={busy !== null} onClick={handleCreate}>
              <Fingerprint />
              {busy === "create" ? "Criando..." : "Criar chave de acesso"}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Este navegador não permite criar chave de acesso.</p>
        )}
      </CardContent>
    </Card>
  );
}
