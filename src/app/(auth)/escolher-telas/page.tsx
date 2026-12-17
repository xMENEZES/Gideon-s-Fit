import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";
import { ONBOARDING_PATH, roleHome } from "@/lib/auth/roles";
import { needsModuleChoice } from "@/lib/modules";
import { ModulesForm } from "@/components/shared/modules-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Primeiro acesso, depois de escolher o perfil: quais telas a pessoa quer usar para si mesma.
// Aparece uma vez só (profiles.modules_chosen); depois a escolha muda em Configurações > Opções de Uso.
export default async function EscolherTelasPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect(ONBOARDING_PATH);
  if (!needsModuleChoice(profile)) redirect(roleHome(profile.role));

  const isTrainer = profile.role === "trainer";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isTrainer ? "Quer usar o app também para você?" : "O que você quer usar?"}</CardTitle>
        <CardDescription>
          {isTrainer
            ? "Escolha se quer montar o seu próprio treino e/ou dieta. Isso não muda nada para os seus alunos."
            : "Escolha as telas que vão aparecer para você. Pode marcar as duas."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ModulesForm
          role={isTrainer ? "trainer" : "standard"}
          initial={isTrainer ? { workout: false, diet: false } : { workout: true, diet: true }}
          mode="first-access"
        />
      </CardContent>
    </Card>
  );
}
