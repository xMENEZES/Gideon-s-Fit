"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteMyAccount } from "@/lib/actions/account";
import { signOutForAccountDeletion } from "@/lib/actions/auth";
import { RECENT_LOGIN_MINUTES } from "@/lib/session-policy";
import { ACCOUNT_DELETED_KEY } from "@/lib/account-deleted";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function DeleteAccountForm({ email }: { email: string }) {
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  async function handleDelete(event: React.FormEvent) {
    event.preventDefault();
    if (!matches) return;
    setPending(true);
    const result = await deleteMyAccount(typed);
    if (result && "needsReauth" in result && result.needsReauth) {
      setPending(false);
      setNeedsReauth(true);
      return;
    }
    if (result?.error) {
      setPending(false);
      toast.error(result.error);
      return;
    }
    // O aviso aparece na tela inicial (a troca de página apagaria um aviso mostrado aqui).
    try {
      sessionStorage.setItem(ACCOUNT_DELETED_KEY, "1");
    } catch {
      // Sem acesso ao armazenamento: segue para a tela inicial sem o aviso.
    }
    window.location.href = "/";
  }

  if (needsReauth) {
    return (
      <form action={signOutForAccountDeletion} className="flex flex-col gap-3">
        <Alert>
          <AlertDescription>
            Por segurança, a exclusão da conta exige um login feito nos últimos {RECENT_LOGIN_MINUTES} minutos.
            Entre novamente e volte a esta tela.
          </AlertDescription>
        </Alert>
        <Button type="submit" variant="outline" className="self-start">
          Entrar novamente
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={handleDelete} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm-email">
          Para confirmar, digite o e-mail da conta: <span className="font-medium">{email}</span>
        </Label>
        <Input
          id="confirm-email"
          type="email"
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={email}
        />
      </div>
      <Button type="submit" variant="destructive" disabled={!matches || pending} className="self-start">
        <Trash2 />
        {pending ? "Excluindo..." : "Excluir minha conta definitivamente"}
      </Button>
    </form>
  );
}
