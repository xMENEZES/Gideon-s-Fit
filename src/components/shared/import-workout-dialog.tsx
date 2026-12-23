"use client";

import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { previewWorkoutImport, saveWorkoutImport } from "@/lib/actions/import";
import {
  countDraftErrors,
  dayNameError,
  emptyDraftExercise,
  exerciseErrors,
  structureErrors,
  IMPORT_MAX_EXERCISES_PER_DAY,
  type DraftDay,
  type DraftExercise,
  type DraftField,
  type ImportNotice,
} from "@/lib/import/workout-import";
import { addDays, todayBR } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/shared/date-field";
import { DURATION_PRESETS } from "@/components/shared/start-protocol-dialog";
import { CategoryDatalist } from "@/components/shared/category-datalist";
import { CATEGORY_DATALIST_ID } from "@/lib/exercise-category";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const WORKOUT_TEMPLATE_HREF = "/modelos/modelo-treino-gideons-fit.xlsx";
const MAX_FILE_BYTES = 900 * 1024;

const STRENGTH_FIELDS: { field: DraftField; label: string; placeholder: string; inputMode?: "numeric" | "decimal" }[] = [
  { field: "sets", label: "Séries", placeholder: "3", inputMode: "numeric" },
  { field: "reps", label: "Repetições", placeholder: "8-12" },
  { field: "load", label: "Carga (kg)", placeholder: "Opcional", inputMode: "decimal" },
  { field: "rest", label: "Descanso (s)", placeholder: "Opcional", inputMode: "numeric" },
];
const CARDIO_FIELDS: typeof STRENGTH_FIELDS = [
  { field: "minutes", label: "Minutos", placeholder: "20", inputMode: "numeric" },
  { field: "km", label: "Km", placeholder: "Opcional", inputMode: "decimal" },
];

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 md:text-sm";

function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

function ExerciseEditor({
  exercise,
  onChange,
  onRemove,
}: {
  exercise: DraftExercise;
  onChange: (next: DraftExercise) => void;
  onRemove: () => void;
}) {
  const errors = exerciseErrors(exercise);
  const fields = exercise.kind === "cardio" ? CARDIO_FIELDS : STRENGTH_FIELDS;
  const set = (field: DraftField, value: string) =>
    onChange({ ...exercise, [field]: value, ...(field === "name" ? { suggestion: undefined } : {}) });

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {exercise.row ? `Linha ${exercise.row} da planilha` : "Incluído na revisão"}
        </span>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onRemove} aria-label="Remover exercício">
          <Trash2 />
        </Button>
      </div>

      <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[auto_1fr]">
        <select
          aria-label="Como registrar"
          value={exercise.kind}
          onChange={(e) => onChange({ ...exercise, kind: e.target.value === "cardio" ? "cardio" : "strength" })}
          className={selectClass}
        >
          <option value="strength">Séries e repetições</option>
          <option value="cardio">Tempo ou distância</option>
        </select>
        <div className="flex flex-col gap-1">
          <Input
            aria-label={exercise.kind === "cardio" ? "Atividade" : "Exercício"}
            placeholder={exercise.kind === "cardio" ? "Atividade (ex.: Esteira)" : "Nome do exercício"}
            value={exercise.name}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={!!errors.name}
          />
          <FieldError message={errors.name} />
          {exercise.suggestion && (
            <button
              type="button"
              onClick={() => onChange({ ...exercise, name: exercise.suggestion!, suggestion: undefined })}
              className="self-start text-xs font-medium text-primary-ink hover:underline"
            >
              Usar &quot;{exercise.suggestion}&quot; (do catálogo)
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {fields.map(({ field, label, placeholder, inputMode }) => (
          <label key={field} className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{label}</span>
            <Input
              value={exercise[field]}
              placeholder={placeholder}
              inputMode={inputMode}
              onChange={(e) => set(field, e.target.value)}
              aria-invalid={!!errors[field]}
            />
            <FieldError message={errors[field]} />
          </label>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Tipo de exercício (opcional)</span>
          <Input
            value={exercise.category}
            placeholder="Ex.: Resistência"
            list={CATEGORY_DATALIST_ID}
            autoComplete="off"
            onChange={(e) => set("category", e.target.value)}
            aria-invalid={!!errors.category}
          />
          <FieldError message={errors.category} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Vídeo (opcional)</span>
          <Input
            value={exercise.video}
            placeholder="https://..."
            inputMode="url"
            onChange={(e) => set("video", e.target.value)}
            aria-invalid={!!errors.video}
          />
          <FieldError message={errors.video} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Observação (opcional)</span>
          <Input value={exercise.notes} onChange={(e) => set("notes", e.target.value)} aria-invalid={!!errors.notes} />
          <FieldError message={errors.notes} />
        </label>
      </div>
    </div>
  );
}

// Importar o treino de uma planilha (modelo do app ou planilha própria com os mesmos títulos).
// Passos: enviar o arquivo; revisar e corrigir o que a planilha trouxe; escolher o término e salvar.
// O treino salvo vira o protocolo ativo e o atual vai para o histórico, como no "Novo protocolo".
export function ImportWorkoutDialog({
  studentId,
  hasActiveProtocol,
}: {
  studentId: string;
  hasActiveProtocol: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"upload" | "review">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [days, setDays] = useState<DraftDay[]>([]);
  const [notices, setNotices] = useState<ImportNotice[]>([]);
  const [endDate, setEndDate] = useState(() => addDays(todayBR(), 30));
  const [pending, setPending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const currentYear = Number(todayBR().slice(0, 4));

  const errorCount = useMemo(() => countDraftErrors(days), [days]);
  const structure = useMemo(() => structureErrors(days), [days]);
  const exerciseCount = days.reduce((total, day) => total + day.exercises.length, 0);

  function reset() {
    setStep("upload");
    setFile(null);
    setDays([]);
    setNotices([]);
    setEndDate(addDays(todayBR(), 30));
    if (fileInput.current) fileInput.current.value = "";
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) reset();
  }

  async function handleRead(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      toast.error("Escolha a planilha do treino.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("O arquivo excede 900 KB. Envie apenas a planilha do treino.");
      return;
    }
    setPending(true);
    const formData = new FormData();
    formData.append("file", file);
    const result = await previewWorkoutImport(studentId, formData).catch(() => ({
      error: "Não foi possível ler a planilha. Tente novamente.",
    }));
    setPending(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    setDays(result.days);
    setNotices(result.notices);
    setStep("review");
  }

  async function handleSave() {
    setPending(true);
    const result = await saveWorkoutImport(studentId, { endDate, days }).catch(() => ({
      error: "Não foi possível salvar o treino importado. Tente novamente.",
    }));
    setPending(false);
    if ("error" in result && result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Treino importado!");
    handleOpenChange(false);
  }

  const updateDay = (dayIndex: number, next: DraftDay) =>
    setDays((current) => current.map((day, i) => (i === dayIndex ? next : day)));
  const removeDay = (dayIndex: number) => setDays((current) => current.filter((_, i) => i !== dayIndex));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button size="sm" variant="outline" className="w-full sm:w-auto" />}>
        <FileSpreadsheet />
        Importar planilha
      </DialogTrigger>
      {/* minmax(0,1fr): sem isso, com a rolagem vertical, a coluna do grid cresce além da tela no celular. */}
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{step === "upload" ? "Importar treino de planilha" : "Revisar treino importado"}</DialogTitle>
          <DialogDescription>
            {step === "upload"
              ? "Preencha o modelo (ou use sua própria planilha, com os mesmos títulos de coluna) e envie o arquivo. Você poderá revisar tudo antes de salvar."
              : "Confira e corrija o que veio da planilha. Nada foi salvo ainda."}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" ? (
          <form onSubmit={handleRead} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <p className="text-sm font-medium">1. Baixe o modelo</p>
              <p className="text-xs text-muted-foreground">
                Cada coluna traz uma explicação abaixo do título, e a aba &quot;Como preencher&quot; tem exemplos.
                Obrigatórios: Dia e Exercício, além de Séries e Repetições (exercícios por séries) ou Minutos/Km
                (exercícios por tempo ou distância). O campo Tipo aceita qualquer texto (Força, Resistência,
                Funcional...). As demais colunas são opcionais.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                nativeButton={false}
                render={<a href={WORKOUT_TEMPLATE_HREF} download />}
              >
                <Download />
                Baixar modelo (.xlsx)
              </Button>
            </div>

            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <label htmlFor="import-workout-file" className="text-sm font-medium">
                2. Envie a planilha preenchida
              </label>
              <p className="text-xs text-muted-foreground">Arquivo .xlsx, .xls ou .csv de até 900 KB.</p>
              <input
                id="import-workout-file"
                ref={fileInput}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-transparent file:px-2.5 file:py-1 file:text-sm file:text-foreground"
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={pending || !file}>
                {pending ? "Lendo..." : "Ler planilha"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <CategoryDatalist />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>
                {days.length} {days.length === 1 ? "dia" : "dias"} · {exerciseCount}{" "}
                {exerciseCount === 1 ? "exercício" : "exercícios"}
              </span>
              {errorCount > 0 ? (
                <span className="font-medium text-destructive">
                  {errorCount} {errorCount === 1 ? "item para corrigir" : "itens para corrigir"}
                </span>
              ) : (
                <span className="font-medium text-primary-ink">Tudo certo para salvar</span>
              )}
            </div>

            {(notices.length > 0 || structure.length > 0) && (
              <div className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-medium">
                  <TriangleAlert className="size-3.5" />
                  Atenção
                </p>
                {structure.map((message) => (
                  <p key={message}>{message}</p>
                ))}
                {notices.map((notice, i) => (
                  <p key={i}>
                    {notice.row ? `Linha ${notice.row}: ` : ""}
                    {notice.message}
                  </p>
                ))}
              </div>
            )}

            {days.map((day, dayIndex) => {
              const nameError = dayNameError(day.name);
              return (
                <section key={dayIndex} className="flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <div className="flex flex-1 flex-col gap-1">
                      <Input
                        aria-label="Nome do dia"
                        value={day.name}
                        placeholder="Nome do dia (ex.: Treino A)"
                        onChange={(e) => updateDay(dayIndex, { ...day, name: e.target.value })}
                        aria-invalid={!!nameError}
                        className="font-medium"
                      />
                      <FieldError message={nameError} />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removeDay(dayIndex)}
                      aria-label={`Remover o dia ${day.name}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>

                  {day.exercises.map((exercise, exIndex) => (
                    <ExerciseEditor
                      key={exIndex}
                      exercise={exercise}
                      onChange={(next) =>
                        updateDay(dayIndex, {
                          ...day,
                          exercises: day.exercises.map((item, i) => (i === exIndex ? next : item)),
                        })
                      }
                      onRemove={() =>
                        updateDay(dayIndex, { ...day, exercises: day.exercises.filter((_, i) => i !== exIndex) })
                      }
                    />
                  ))}

                  {day.exercises.length < IMPORT_MAX_EXERCISES_PER_DAY && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="self-start"
                      onClick={() => updateDay(dayIndex, { ...day, exercises: [...day.exercises, emptyDraftExercise()] })}
                    >
                      <Plus />
                      Adicionar exercício
                    </Button>
                  )}
                </section>
              );
            })}

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <span className="text-sm font-medium">Data de término</span>
              <DateField
                label="Término"
                value={endDate}
                onChange={setEndDate}
                minYear={currentYear}
                maxYear={currentYear + 1}
              />
              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((preset) => (
                  <Button
                    key={preset.days}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setEndDate(addDays(todayBR(), preset.days))}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              {hasActiveProtocol && (
                <p className="text-xs text-muted-foreground">
                  Ao salvar, o treino atual será encerrado e movido para o histórico, com as cargas já registradas.
                </p>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={reset} disabled={pending}>
                Enviar outro arquivo
              </Button>
              <Button type="button" onClick={handleSave} disabled={pending || errorCount > 0}>
                {pending ? "Salvando..." : "Salvar treino"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
