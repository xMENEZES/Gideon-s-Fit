"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { ACCOUNT_DELETED_KEY, ACCOUNT_DELETED_MESSAGE } from "@/lib/account-deleted";

// Tela inicial: mostra uma vez o aviso de conta excluída (marca gravada pelo DeleteAccountForm).
export function AccountDeletedNotice() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(ACCOUNT_DELETED_KEY)) {
        sessionStorage.removeItem(ACCOUNT_DELETED_KEY);
        toast.success(ACCOUNT_DELETED_MESSAGE);
      }
    } catch {
      // Sem acesso ao armazenamento (modo privado restrito): segue sem o aviso.
    }
  }, []);
  return null;
}
