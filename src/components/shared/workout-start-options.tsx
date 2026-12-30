"use client";

import { FileSpreadsheet, PencilLine, Sparkles } from "lucide-react";
import { GenerateWorkoutButton } from "@/components/shared/generate-workout-button";
import { ImportWorkoutDialog } from "@/components/shared/import-workout-dialog";
import { StartProtocolDialog, type SourceOption } from "@/components/shared/start-protocol-dialog";
import { AddWorkoutDayDialog } from "@/components/shared/add-workout-day-dialog";

// Uma forma de começar (ícone, título, descrição e o botão). Usada também na dieta vazia.
export function StartOption({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-primary-ink [&_svg]:size-5">{icon}</span>
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {/* No celular o botão ocupa a largura toda (igual nas três opções); em telas maiores, o tamanho dele. */}
      <div className="shrink-0 sm:pl-3 [&>*]:w-full sm:[&>*]:w-auto">{children}</div>
    </div>
  );
}

// O que aparece quando ainda não há treino montado: as formas de começar, lado a lado.
// No plano próprio são três (gerar, importar, montar do zero); no aluno do profissional, duas
// (o gerador é só para o plano próprio). Com protocolo criado mas sem nenhum dia, "montar do zero"
// abre o "Novo dia de treino"; sem protocolo, o "Novo protocolo" (que também usa modelos).
// Enquanto este bloco aparece, a página esconde os botões repetidos do topo (ProtocolHeader
// com `startOptionsShown` e o "Novo dia" acima da lista).
export function WorkoutStartOptions({
  studentId,
  ownPlan,
  protocolId,
  templates,
  sourceStudents,
}: {
  studentId: string;
  ownPlan: boolean;
  // Protocolo ativo sem dias (nulo quando ainda não há protocolo).
  protocolId: string | null;
  templates?: SourceOption[];
  sourceStudents?: SourceOption[];
}) {
  const hasTemplates = (templates?.length ?? 0) > 0;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
      <div>
        <p className="font-medium">{ownPlan ? "Como você quer começar?" : "Como montar o treino deste aluno?"}</p>
        <p className="text-sm text-muted-foreground">
          {protocolId
            ? "O protocolo já foi criado, mas ainda não tem nenhum dia de treino."
            : ownPlan
              ? "Você ainda não tem um treino. Escolha como criar o seu:"
              : "Este aluno ainda não tem treino. Escolha como criar:"}
        </p>
      </div>

      {ownPlan && (
        <StartOption
          icon={<Sparkles />}
          title="Gerar um treino para mim"
          description="Responda a algumas perguntas e receba uma sugestão pronta, que você pode editar depois."
        >
          <GenerateWorkoutButton variant="default" />
        </StartOption>
      )}

      <StartOption
        icon={<FileSpreadsheet />}
        title="Importar uma planilha"
        description="Já tem o treino no Excel ou no Google Planilhas? Baixe o modelo do Gideon's, preencha e envie."
      >
        <ImportWorkoutDialog studentId={studentId} hasActiveProtocol={!!protocolId} />
      </StartOption>

      <StartOption
        icon={<PencilLine />}
        title="Montar do zero"
        description={
          protocolId
            ? "Adicione os dias de treino e, em cada um, os exercícios."
            : hasTemplates
              ? "Crie o protocolo e adicione os dias e exercícios, ou comece a partir de um dos seus modelos."
              : "Crie o protocolo e adicione os dias e exercícios um a um."
        }
      >
        {protocolId ? (
          <AddWorkoutDayDialog studentId={studentId} protocolId={protocolId} />
        ) : (
          <StartProtocolDialog
            studentId={studentId}
            type="workout"
            hasActiveProtocol={false}
            templates={templates}
            sourceStudents={sourceStudents}
          />
        )}
      </StartOption>
    </section>
  );
}
