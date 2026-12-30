"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { TurnstileWidget, useCaptcha } from "@/components/shared/turnstile-widget";
import { LastLoginTag } from "@/components/shared/last-login-tag";
import { saveLastLogin } from "@/lib/last-login";
import { CAPTCHA_FAILED_MESSAGE } from "@/lib/login-throttle";
import { passkeyErrorMessage, passkeySupported } from "@/lib/passkey";
import { cn } from "@/lib/utils";

const noSubscription = () => () => {};
// Quanto o toque espera pela verificação anti-robô antes de desistir com aviso.
const CAPTCHA_WAIT_MS = 15_000;

// "Entrar com chave de acesso" (tela de login). Só aparece em navegador que suporta chave de acesso.
// O Supabase exige o CAPTCHA também aqui. O botão fica liberado desde o início: se o token ainda não
// chegou no toque, mostra "Verificando..." e segue sozinho quando ele chegar. Veja
// docs/dev/chave-de-acesso.md.
export function PasskeySignInButton({ lastUsed = false, className }: { lastUsed?: boolean; className?: string }) {
  const router = useRouter();
  const supported = useSyncExternalStore(noSubscription, passkeySupported, () => false);
  const captcha = useCaptcha();
  const [status, setStatus] = useState<"idle" | "waiting" | "signing">("idle");
  const [error, setError] = useState<string | null>(null);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const signIn = useCallback(
    async (captchaToken: string | null) => {
      setStatus("signing");
      setError(null);
      const { error } = await createClient().auth.signInWithPasskey({
        options: { captchaToken: captchaToken ?? undefined },
      });
      // O token do CAPTCHA vale uma vez só.
      captcha.reset();
      if (error) {
        setStatus("idle");
        setError(passkeyErrorMessage(error));
        return;
      }
      saveLastLogin("passkey");
      router.push("/");
      router.refresh();
    },
    [captcha, router]
  );

  // Toque feito antes da verificação terminar: segue assim que o widget entregar o token. O aviso
  // vem pelo próprio callback do widget (setToken estável, para o widget não ser recriado).
  const pending = useRef(false);
  const signInRef = useRef(signIn);
  useEffect(() => {
    signInRef.current = signIn;
  }, [signIn]);
  const { setToken } = captcha;
  const handleToken = useCallback(
    (value: string | null) => {
      setToken(value);
      if (value && pending.current) {
        pending.current = false;
        if (waitTimer.current) clearTimeout(waitTimer.current);
        void signInRef.current(value);
      }
    },
    [setToken]
  );
  const widgetCaptcha = useMemo(() => ({ ...captcha, setToken: handleToken }), [captcha, handleToken]);

  useEffect(() => () => {
    if (waitTimer.current) clearTimeout(waitTimer.current);
  }, []);

  if (!supported) return null;

  function handleClick() {
    if (captcha.ready) {
      void signIn(captcha.token);
      return;
    }
    setError(null);
    setStatus("waiting");
    pending.current = true;
    waitTimer.current = setTimeout(() => {
      pending.current = false;
      setStatus("idle");
      setError(CAPTCHA_FAILED_MESSAGE);
    }, CAPTCHA_WAIT_MS);
  }

  const busy = status !== "idle";
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        {lastUsed && <LastLoginTag />}
        <Button
          type="button"
          variant="outline"
          className={cn("w-full", className)}
          disabled={busy}
          aria-busy={busy}
          onClick={handleClick}
        >
          <Fingerprint />
          {status === "waiting" ? "Verificando..." : status === "signing" ? "Entrando..." : "Entrar com chave de acesso"}
        </Button>
      </div>
      {/* Quem confere a pessoa é o aparelho (digital, rosto, PIN, padrão...), conforme o que estiver
          configurado e for aceito nele; por isso o texto não promete um método específico. */}
      <p className="text-center text-xs text-muted-foreground">Use o mesmo desbloqueio do seu aparelho, sem digitar senha</p>
      <TurnstileWidget captcha={widgetCaptcha} />
      {error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
