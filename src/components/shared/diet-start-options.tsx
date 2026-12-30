"use client";

import { PencilLine } from "lucide-react";
import { AddMealDialog } from "@/components/shared/add-meal-dialog";
import { StartProtocolDialog, type SourceOption } from "@/components/shared/start-protocol-dialog";
import { StartOption } from "@/components/shared/workout-start-options";

// Dieta ainda sem refeições: a mesma orientação do treino vazio (WorkoutStartOptions), com a única
// forma de começar que a dieta tem (montar do zero; o Gideon's não gera dieta). Sem protocolo, o
// botão abre o "Novo protocolo" (que também usa modelos); com protocolo sem refeições, a "Nova
// refeição". Enquanto este bloco aparece, a página esconde os botões repetidos do topo.
export function DietStartOptions({
  studentId,
  ownPlan,
  protocolId,
  templates,
  sourceStudents,
}: {
  studentId: string;
  ownPlan: boolean;
  // Protocolo ativo sem refeições (nulo quando ainda não há protocolo).
  protocolId: string | null;
  templates?: SourceOption[];
  sourceStudents?: SourceOption[];
}) {
  const hasTemplates = (templates?.length ?? 0) > 0;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
      <div>
        <p className="font-medium">{ownPlan ? "Como você quer começar?" : "Como montar a dieta deste aluno?"}</p>
        <p className="text-sm text-muted-foreground">
          {protocolId
            ? "O protocolo já foi criado, mas ainda não tem nenhuma refeição."
            : ownPlan
              ? "Você ainda não tem uma dieta. Comece por aqui:"
              : "Este aluno ainda não tem dieta. Comece por aqui:"}
        </p>
      </div>

      <StartOption
        icon={<PencilLine />}
        title="Montar do zero"
        description={
          protocolId
            ? "Adicione as refeições e, em cada uma, os alimentos."
            : hasTemplates
              ? "Crie o protocolo e adicione as refeições, ou comece a partir de um dos seus modelos."
              : "Crie o protocolo e adicione as refeições e os alimentos."
        }
      >
        {protocolId ? (
          <AddMealDialog studentId={studentId} protocolId={protocolId} />
        ) : (
          <StartProtocolDialog
            studentId={studentId}
            type="diet"
            hasActiveProtocol={false}
            templates={templates}
            sourceStudents={sourceStudents}
          />
        )}
      </StartOption>
    </section>
  );
}
