"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { esqueciSenhaSchema, type EsqueciSenhaInput } from "@/lib/validations/auth.schema";
import { TurnstileWidget, useCaptcha } from "@/components/shared/turnstile-widget";
import { CAPTCHA_MESSAGE, EMAIL_LIMIT_MESSAGE } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function EsqueciSenhaPage() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const captcha = useCaptcha();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EsqueciSenhaInput>({ resolver: zodResolver(esqueciSenhaSchema) });

  async function onSubmit(values: EsqueciSenhaInput) {
    setServerError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/auth/confirm`,
      captchaToken: captcha.token ?? undefined,
    });

    if (error) {
      captcha.reset(); // o token vale uma vez só
      setServerError(
        error.code === "captcha_failed"
          ? CAPTCHA_MESSAGE
          : error.code === "over_email_send_rate_limit"
            ? EMAIL_LIMIT_MESSAGE
            : error.status === 429
              ? "Muitos pedidos seguidos. Aguarde alguns minutos e tente novamente."
              : "Não foi possível enviar o e-mail agora. Tente novamente."
      );
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Verifique seu e-mail</CardTitle>
          <CardDescription>
            Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button className="w-full" nativeButton={false} render={<Link href="/login" />}>
            Voltar para o login
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Esqueci minha senha</CardTitle>
        <CardDescription>Informe seu e-mail para receber o link de redefinição.</CardDescription>
      </CardHeader>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="flex flex-col gap-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" autoComplete="email" {...register("email")} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <TurnstileWidget captcha={captcha} />
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isSubmitting || !captcha.ready}>
            {isSubmitting ? "Enviando..." : "Enviar link"}
          </Button>
          <Link href="/login" className="text-sm text-primary-ink hover:underline">
            Voltar para o login
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
