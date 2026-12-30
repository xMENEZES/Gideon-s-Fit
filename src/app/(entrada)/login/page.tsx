"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validations/auth.schema";
import { TurnstileWidget, preloadTurnstile, useCaptcha } from "@/components/shared/turnstile-widget";
import {
  CAPTCHA_FAILED_MESSAGE,
  INVALID_MESSAGE,
  LOCKED_MESSAGE,
  RATE_LIMITED_MESSAGE,
  formatWait,
  type LoginResponse,
} from "@/lib/login-throttle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { PasswordInput } from "@/components/shared/password-input";
import { GoogleButton } from "@/components/shared/google-button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail } from "lucide-react";
import { EntradaShell } from "@/components/shared/entrada-shell";
import { LastLoginTag } from "@/components/shared/last-login-tag";
import { PasskeySignInButton } from "@/components/shared/passkey-sign-in-button";
import { readLastLogin, saveLastLogin, type LoginMethod } from "@/lib/last-login";
import { SESSION_END_MESSAGES, parseSessionEndReason, type SessionEndReason } from "@/lib/session-policy";

// O valor só muda quando a pessoa entra (e sai desta tela), então não há o que observar.
const noSubscription = () => () => {};

// Motivo de a sessão ter terminado (/login?sessao=...), lido do endereço depois de montar.
const readSessionEnd = () => parseSessionEndReason(new URLSearchParams(window.location.search).get("sessao"));

export default function LoginPage() {
  // A verificação anti-robô começa a baixar junto com a página (o botão da chave de acesso a usa logo).
  preloadTurnstile();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  // Espera imposta pelo servidor: de quanto, para qual e-mail, e o que falta (atualizado a cada segundo).
  const [lock, setLock] = useState<{ seconds: number; email: string; id: number } | null>(null);
  const [remaining, setRemaining] = useState(0);
  const captcha = useCaptcha();
  // E-mail e senha ficam atrás do botão "Entrar com e-mail" (Google é a forma principal).
  const [emailOpen, setEmailOpen] = useState(false);
  // Selo "Último acesso": lido depois de montar (só existe no navegador, não no servidor).
  const lastLogin = useSyncExternalStore<LoginMethod | null>(noSubscription, readLastLogin, () => null);
  const sessionEnd = useSyncExternalStore<SessionEndReason | null>(noSubscription, readSessionEnd, () => null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const emailValue = useWatch({ control, name: "email" });

  useEffect(() => {
    if (!lock) return;
    const deadline = Date.now() + lock.seconds * 1000;
    const timer = setInterval(() => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(timer);
        setLock(null);
        setRemaining(0);
        setServerError(null);
      } else {
        setRemaining(left);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lock]);

  // Com outro e-mail no campo, o botão volta: o servidor decide de novo e responde com a espera certa.
  const locked = lock !== null && remaining > 0 && lock.email === emailValue;

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    let data: LoginResponse | null = null;
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, captchaToken: captcha.token ?? undefined }),
      });
      data = (await response.json()) as LoginResponse;
    } catch {
      captcha.reset();
      setServerError("Não foi possível entrar. Verifique a conexão e tente novamente.");
      return;
    }

    if (data.ok) {
      saveLastLogin("email");
      router.push("/");
      router.refresh();
      return;
    }
    // O token do CAPTCHA vale uma vez só: pede outro para a próxima tentativa.
    captcha.reset();

    if (data.error === "captcha") {
      setServerError(CAPTCHA_FAILED_MESSAGE);
      return;
    }
    if (data.error === "rate_limited") {
      setServerError(RATE_LIMITED_MESSAGE);
      return;
    }
    if (data.retryAfter) {
      const seconds = data.retryAfter;
      setLock((prev) => ({ seconds, email: values.email, id: (prev?.id ?? 0) + 1 }));
      setRemaining(seconds);
    }
    setServerError(data.error === "locked" ? LOCKED_MESSAGE : INVALID_MESSAGE);
  }

  return (
    <EntradaShell subtitle="Acesse sua conta" compact={emailOpen}>
          {sessionEnd && (
            <Alert role="status">
              <AlertDescription>{SESSION_END_MESSAGES[sessionEnd]}</AlertDescription>
            </Alert>
          )}

          <GoogleButton label="Continuar com Google" lastUsed={lastLogin === "google"} className="h-11" />

          <div className="relative">
            {lastLogin === "email" && <LastLoginTag />}
            <Button
              type="button"
              variant={emailOpen ? "secondary" : "outline"}
              className="h-11 w-full"
              aria-expanded={emailOpen}
              aria-controls="login-email-form"
              onClick={() => setEmailOpen((open) => !open)}
            >
              <Mail />
              Entrar com e-mail
            </Button>
          </div>

          {emailOpen && (
            <Card id="login-email-form">
              <form noValidate onSubmit={handleSubmit(onSubmit)}>
                <CardContent className="flex flex-col gap-4">
                  {serverError && (
                    <Alert variant="destructive">
                      <AlertDescription>
                        {serverError}
                        {locked && (
                          <>
                            {" "}
                            Tente de novo em <strong className="tabular-nums">{formatWait(remaining)}</strong>.
                          </>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input id="email" type="email" autoComplete="email" autoFocus {...register("email")} />
                    {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Senha</Label>
                      <Link href="/esqueci-senha" className="text-xs text-primary-ink hover:underline">
                        Esqueci minha senha
                      </Link>
                    </div>
                    <PasswordInput id="password" autoComplete="current-password" {...register("password")} />
                    {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
                  </div>
                  <TurnstileWidget captcha={captcha} />
                  <Button type="submit" className="w-full" disabled={isSubmitting || locked || !captcha.ready}>
                    {isSubmitting ? "Entrando..." : locked ? `Aguarde ${formatWait(remaining)}` : "Entrar"}
                  </Button>
                </CardContent>
              </form>
            </Card>
          )}

          <PasskeySignInButton lastUsed={lastLogin === "passkey"} className="h-11" />

          <p className="pt-1 text-center text-sm text-muted-foreground">
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-medium text-primary-ink hover:underline">
              Criar conta
            </Link>
          </p>

    </EntradaShell>
  );
}
