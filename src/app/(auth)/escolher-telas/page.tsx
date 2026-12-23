import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";
import { ONBOARDING_PATH, roleHome } from "@/lib/auth/roles";
import { needsModuleChoice } from "@/lib/modules";
import { ModulesForm } from "@/components/shared/modules-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Primeiro acesso, depois de escolher o perfil: quais telas a pessoa quer usar para si mesma.
// Aparece uma vez só (profiles.modules_chosen); depois a escolha muda em Configurações > Opções de uso.
export default async function EscolherTelasPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect(ONBOARDING_PATH);
  if (!needsModuleChoice(profile)) redirect(roleHome(profile.role));

  const isTrainer = profile.role === "trainer";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isTrainer ? "Quer usar o Gideon's também para você?" : "O que você quer usar?"}</CardTitle>
        <CardDescription>
          {isTrainer
            ? "Escolha se deseja montar o seu próprio treino, a sua dieta ou ambos. Isso não altera nada para os seus alunos."
            : "Escolha as telas que aparecerão para você. Você pode marcar as duas."}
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
