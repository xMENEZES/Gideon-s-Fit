"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { TurnstileWidget, useCaptcha } from "@/components/shared/turnstile-widget";
import { LastLoginTag } from "@/components/shared/last-login-tag";
import { saveLastLogin } from "@/lib/last-login";
import { passkeyErrorMessage, passkeySupported } from "@/lib/passkey";
import { cn } from "@/lib/utils";

const noSubscription = () => () => {};

// "Entrar com chave de acesso" (tela de login). Só aparece em navegador que suporta chave de acesso.
// O Supabase exige o CAPTCHA também aqui, então o widget fica montado (invisível na maior parte das
// vezes) e o botão libera quando o token chega. Veja docs/dev/chave-de-acesso.md.
export function PasskeySignInButton({ lastUsed = false, className }: { lastUsed?: boolean; className?: string }) {
  const router = useRouter();
  const supported = useSyncExternalStore(noSubscription, passkeySupported, () => false);
  const captcha = useCaptcha();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!supported) return null;

  async function handleClick() {
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPasskey({
      options: { captchaToken: captcha.token ?? undefined },
    });
    // O token do CAPTCHA vale uma vez só.
    captcha.reset();
    if (error) {
      setPending(false);
      setError(passkeyErrorMessage(error));
      return;
    }
    saveLastLogin("passkey");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        {lastUsed && <LastLoginTag />}
        <Button
          type="button"
          variant="outline"
          className={cn("w-full", className)}
          disabled={pending || !captcha.ready}
          onClick={handleClick}
        >
          <Fingerprint />
          {pending ? "Entrando..." : "Entrar com chave de acesso"}
        </Button>
      </div>
      <TurnstileWidget captcha={captcha} />
      {error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
