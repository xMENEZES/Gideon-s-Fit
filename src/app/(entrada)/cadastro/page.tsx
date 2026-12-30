"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { cadastroSchema, type CadastroInput } from "@/lib/validations/auth.schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput } from "@/components/shared/password-input";
import { TurnstileWidget, useCaptcha } from "@/components/shared/turnstile-widget";
import { PasswordRequirements } from "@/components/shared/password-requirements";
import { passwordErrorMessage } from "@/lib/auth-errors";
import { GoogleButton } from "@/components/shared/google-button";
import { ProfileTypeSelector } from "@/components/shared/profile-type-selector";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail } from "lucide-react";
import { EntradaShell } from "@/components/shared/entrada-shell";

export default function CadastroPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const captcha = useCaptcha();
  // Nome, e-mail e senha ficam atrás de "Criar conta com e-mail" (Google é a forma principal).
  const [emailOpen, setEmailOpen] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CadastroInput>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: { acceptTerms: false },
  });

  const role = watch("role");
  const acceptTerms = watch("acceptTerms");
  const passwordValue = useWatch({ control, name: "password" }) ?? "";

  async function onSubmit(values: CadastroInput) {
    setServerError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          role: values.role,
          full_name: values.fullName,
          terms_accepted_at: new Date().toISOString(),
        },
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        captchaToken: captcha.token ?? undefined,
      },
    });

    if (error) {
      captcha.reset(); // o token vale uma vez só
      setServerError(
        passwordErrorMessage(error, "Não foi possível criar a conta. Verifique os dados e tente novamente.")
      );
      return;
    }

    if (data.session) {
      window.location.href = "/";
      return;
    }
    setCheckEmail(true);
  }

  if (checkEmail) {
    return (
      <EntradaShell subtitle="Falta pouco">
        <Card>
          <CardHeader>
            <CardTitle>Confirme seu e-mail</CardTitle>
            <CardDescription>
              Enviamos um link de confirmação para o seu e-mail. Abra-o para ativar a conta e entrar.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" nativeButton={false} render={<Link href="/login" />}>
              Ir para o login
            </Button>
          </CardFooter>
        </Card>
      </EntradaShell>
    );
  }

  return (
    <EntradaShell subtitle="Crie sua conta" compact={emailOpen} brandArea="third">
      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Como você vai usar o Gideon&apos;s?</p>
        <ProfileTypeSelector
          value={role}
          onChange={(value) => setValue("role", value, { shouldValidate: true })}
        />
        {errors.role && <p className="text-sm text-destructive">{errors.role.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={acceptTerms === true}
            onCheckedChange={(checked) => setValue("acceptTerms", checked === true, { shouldValidate: true })}
          />
          <span>
            Li e aceito os{" "}
            <Link href="/termos" target="_blank" className="font-medium text-primary-ink hover:underline">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" target="_blank" className="font-medium text-primary-ink hover:underline">
              Política de Privacidade
            </Link>
            .
          </span>
        </label>
        {errors.acceptTerms && <p className="text-sm text-destructive">{errors.acceptTerms.message}</p>}
      </div>

      <GoogleButton label="Continuar com Google" profile={role} disabled={!acceptTerms} className="h-11" />

      <Button
        type="button"
        variant={emailOpen ? "secondary" : "outline"}
        className="h-11 w-full"
        aria-expanded={emailOpen}
        aria-controls="cadastro-email-form"
        onClick={() => setEmailOpen((open) => !open)}
      >
        <Mail />
        Criar conta com e-mail
      </Button>

      {emailOpen && (
        <Card id="cadastro-email-form">
          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">Nome completo</Label>
                <Input id="fullName" autoComplete="name" autoFocus {...register("fullName")} />
                {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" autoComplete="email" {...register("email")} />
                {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Senha</Label>
                <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
                <PasswordRequirements value={passwordValue} />
                {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="confirmPassword">Confirme a senha</Label>
                <PasswordInput id="confirmPassword" autoComplete="new-password" {...register("confirmPassword")} />
                {errors.confirmPassword && (
                  <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>
              <TurnstileWidget captcha={captcha} />
              <Button type="submit" className="w-full" disabled={isSubmitting || !captcha.ready}>
                {isSubmitting ? "Criando conta..." : "Criar conta"}
              </Button>
            </CardContent>
          </form>
        </Card>
      )}

      <p className="pt-1 text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-primary-ink hover:underline">
          Entrar
        </Link>
      </p>
    </EntradaShell>
  );
}
