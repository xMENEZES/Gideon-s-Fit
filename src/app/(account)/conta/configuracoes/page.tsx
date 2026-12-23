import { redirect } from "next/navigation";
import { Dumbbell, Utensils } from "lucide-react";
import { getProfile } from "@/lib/auth/session";
import { getOwnTeamStudent } from "@/lib/data/students";
import { getOwnPlan } from "@/lib/team/solo";
import { ModulesForm } from "@/components/shared/modules-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Configurações > Opções de uso: telas que a pessoa usa (Treino e/ou Dieta).
// - Usuário Padrão e profissional mudam aqui (o profissional, só para o próprio treino/dieta).
// - Aluno de time só vê: quem define é o profissional. Ao sair do time volta a valer a escolha dele.
export default async function ConfiguracoesPage() {
  const profile = await getProfile();
  if (profile?.role === "admin") redirect("/conta/informacoes");

  if (profile?.role === "student") {
    const team = await getOwnTeamStudent();
    const items = [
      { label: "Treino", on: team?.has_workout ?? true, icon: Dumbbell },
      { label: "Dieta", on: team?.has_diet ?? true, icon: Utensils },
    ];
    return (
      <Card>
        <CardHeader>
          <CardTitle>Telas</CardTitle>
          <CardDescription>
            Enquanto você fizer parte de um time, as suas telas são definidas pelo seu profissional. Ao sair do time, a
            sua escolha volta a valer.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {items.map((item) => (
            <div key={item.label} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
              <item.icon className="size-5 shrink-0 text-primary-ink" />
              <span className="flex-1 font-medium">{item.label}</span>
              <span className={item.on ? "text-primary-ink" : "text-muted-foreground"}>
                {item.on ? "Ativada" : "Desativada"}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  const isTrainer = profile?.role === "trainer";
  const plan = await getOwnPlan();
  const initial = plan
    ? { workout: plan.workout, diet: plan.diet }
    : isTrainer
      ? { workout: false, diet: false }
      : { workout: true, diet: true };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isTrainer ? "Meu próprio treino e dieta" : "Telas"}</CardTitle>
        <CardDescription>
          {isTrainer
            ? "Use o Gideon's também para você, ativando o seu próprio treino ou dieta. Isso não altera nada para os seus alunos."
            : "Escolha as telas que aparecem para você. Ao desativar uma tela, ela fica oculta, mas nada do que você montou é apagado. Enquanto estiver desativada, o Status não avalia esses dias."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ModulesForm role={isTrainer ? "trainer" : "standard"} initial={initial} mode="settings" />
      </CardContent>
    </Card>
  );
}
