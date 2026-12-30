"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Pencil, Plus, Repeat, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type {
  CardioLogFormInput,
  CardioLogInput,
  LoadLogFormInput,
  LoadLogInput,
} from "@/lib/validations/workout.schema";
import { lazyZodResolver } from "@/lib/lazy-zod-resolver";
import { createCardioLog, createLoadLog, deleteLoadLog, updateLoadLog } from "@/lib/actions/workouts";
import { formatChartDate } from "@/lib/load-chart-data";
import { EQUIPMENT_OPTIONS, type LoadEquipment } from "@/lib/equipment";
import { MAX_LOAD_ROWS, rowsError, rowsFromLog, rowsToInput, type LoadRow } from "@/lib/load-rows";
import {
  cardioSummary,
  repeatCardio,
  repeatStrength,
  strengthPrefill,
  strengthSummary,
  type CardioLog,
  type StrengthLog,
} from "@/lib/log-summary";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Registro de carga (ou da sessão de cardio) dentro do card do exercício, sem janela por cima:
// "Registrar" abre o formulário no próprio card (já com os valores da última vez), "Igual à última"
// grava o mesmo registro com um toque e "Editar" corrige o registro de hoje. Só um card fica aberto
// por vez. Depois de gravar aparece "Desfazer" por alguns segundos.

const OPEN_EVENT = "gf:log-panel-open";
const UNDO_MS = 6000;

type Mode = "closed" | "new" | "edit";

type LoggedStrength = StrengthLog & { id?: string; logged_at: string };
type LoggedCardio = CardioLog & { id?: string; logged_at: string };

function useSinglePanel(id: string, open: boolean, close: () => void) {
  // Ao abrir este card, avisa os outros, que fecham o deles.
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
  }, [open, id]);
  useEffect(() => {
    function onOpen(event: Event) {
      if ((event as CustomEvent<string>).detail !== id) close();
    }
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [id, close]);
}

function offerUndo(message: string, studentId: string, logId: string | undefined) {
  toast.success(message, {
    duration: UNDO_MS,
    action: logId
      ? {
          label: "Desfazer",
          onClick: async () => {
            const result = await deleteLoadLog(studentId, logId);
            if (result?.error) toast.error(result.error);
            else toast.success("Registro desfeito.");
          },
        }
      : undefined,
  });
}

// Uma linha só: se não couber, termina em "..." (o texto completo fica no title).
function SummaryLine({ label, text, date }: { label: string; text: string; date?: string }) {
  const suffix = date ? ` · ${formatChartDate(date)}` : "";
  return (
    <p className="truncate text-xs text-muted-foreground" title={`${label}: ${text}${suffix}`}>
      {label}: <span className="font-medium text-foreground">{text}</span>
      {suffix}
    </p>
  );
}

export function StrengthLogPanel({
  studentId,
  exerciseId,
  plannedSets,
  latest,
  today,
}: {
  studentId: string;
  exerciseId: string;
  // Séries definidas no exercício: valem quando a pessoa deixa "Séries feitas" em branco.
  plannedSets: number | null;
  // Registro mais recente do exercício (o que "Igual à última" copia e o que "Editar" corrige).
  latest: LoggedStrength | null;
  today?: string;
}) {
  const panelId = useId();
  const [mode, setMode] = useState<Mode>("closed");
  const [busy, setBusy] = useState<"repeat" | "delete" | null>(null);
  const [equipment, setEquipment] = useState<LoadEquipment | null>(null);
  // Um peso por linha, cada um com as suas repetições (uma linha = o caso comum).
  const [rows, setRows] = useState<LoadRow[]>([{ weight: "", reps: "" }]);
  const [rowsProblem, setRowsProblem] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const loggedToday = !!latest && !!today && latest.logged_at === today;
  const canEdit = loggedToday && !!latest?.id;

  const close = useCallback(() => setMode("closed"), []);
  useSinglePanel(panelId, mode !== "closed", close);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoadLogFormInput, unknown, LoadLogInput>({
    // A validação (zod) só é carregada no primeiro envio: não pesa na abertura da tela de treino.
    resolver: lazyZodResolver<LoadLogFormInput, LoadLogInput>(() =>
      import("@/lib/validations/workout.schema").then((m) => m.loadLogSchema)
    ),
  });

  function open(next: Exclude<Mode, "closed">) {
    const prefill = latest ? strengthPrefill(latest) : null;
    reset({ weightKg: "", repsDone: "", setsDone: prefill?.setsDone ?? "" });
    setRows(rowsFromLog(latest));
    setRowsProblem(null);
    setEquipment(prefill?.equipment ?? null);
    setMode(next);
  }

  // O formulário aberto fica à vista (no celular o teclado pode cobrir o fim do card).
  useEffect(() => {
    if (mode === "closed" || !formRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [mode]);

  function updateRow(index: number, field: keyof LoadRow, value: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    setRowsProblem(null);
  }

  function addRow() {
    if (rows.length >= MAX_LOAD_ROWS) return;
    const index = rows.length;
    setRows((current) => [...current, { weight: "", reps: "" }]);
    // Foco no peso da linha nova (depois de ela aparecer).
    requestAnimationFrame(() => document.getElementById(`${panelId}-weight-${index}`)?.focus());
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
    setRowsProblem(null);
  }

  // As linhas viram o formato de sempre ("20 + 25" / "12 + 10") antes da validação do formulário.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = rowsError(rows);
    setRowsProblem(problem);
    if (problem) return;
    const input = rowsToInput(rows);
    setValue("weightKg", input.weightKg);
    setValue("repsDone", input.repsDone ?? "");
    void handleSubmit(onSubmit)();
  }

  async function onSubmit(values: LoadLogInput) {
    const payload = { ...values, equipment: equipment ?? undefined };
    if (mode === "edit" && latest?.id) {
      const result = await updateLoadLog(studentId, latest.id, payload);
      if (result?.error) return void toast.error(result.error);
      toast.success("Registro atualizado.");
    } else {
      const result = await createLoadLog(studentId, exerciseId, payload);
      if (result?.error) return void toast.error(result.error);
      offerUndo("Carga registrada.", studentId, result && "id" in result ? result.id : undefined);
    }
    setMode("closed");
  }

  async function repeatLast() {
    if (!latest) return;
    setBusy("repeat");
    const result = await createLoadLog(studentId, exerciseId, repeatStrength(latest));
    setBusy(null);
    if (result?.error) return void toast.error(result.error);
    offerUndo(`Registrado: ${strengthSummary(latest)}`, studentId, result && "id" in result ? result.id : undefined);
  }

  async function handleDelete() {
    if (!latest?.id) return;
    if (!window.confirm(`Excluir o registro de ${formatChartDate(latest.logged_at)}? Esta ação não pode ser desfeita.`)) return;
    setBusy("delete");
    const result = await deleteLoadLog(studentId, latest.id);
    setBusy(null);
    if (result?.error) return void toast.error(result.error);
    toast.success("Registro excluído.");
    setMode("closed");
  }

  if (mode !== "closed") {
    const editing = mode === "edit";
    const multi = rows.length > 1;
    return (
      <form
        noValidate
        ref={formRef}
        onSubmit={submit}
        aria-label={editing ? "Editar registro de hoje" : "Registrar carga"}
        className="flex scroll-mb-24 flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3 animate-in fade-in-0 slide-in-from-top-2 duration-200 motion-reduce:animate-none"
      >
        <p className="text-sm font-medium">{editing ? "Editar registro de hoje" : "Registrar carga"}</p>
        <div className="flex flex-col gap-1.5">
          <div className={cn("grid items-center gap-x-2", multi ? "grid-cols-[1.25rem_1fr_1fr_2rem]" : "grid-cols-2")}>
            {multi && <span />}
            <Label htmlFor={`${panelId}-weight-0`}>Carga (kg)</Label>
            <Label htmlFor={`${panelId}-reps-0`}>Repetições</Label>
            {multi && <span />}
          </div>
          {rows.map((row, index) => (
            <div
              key={index}
              className={cn("grid items-center gap-x-2", multi ? "grid-cols-[1.25rem_1fr_1fr_2rem]" : "grid-cols-2")}
            >
              {multi && <span className="text-center text-xs text-muted-foreground">{index + 1}º</span>}
              <Input
                id={`${panelId}-weight-${index}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ex.: 20"
                aria-label={multi ? `Carga do ${index + 1}º peso (kg)` : undefined}
                value={row.weight}
                onChange={(event) => updateRow(index, "weight", event.target.value)}
              />
              <Input
                id={`${panelId}-reps-${index}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ex.: 12"
                aria-label={multi ? `Repetições do ${index + 1}º peso` : undefined}
                value={row.reps}
                onChange={(event) => updateRow(index, "reps", event.target.value)}
              />
              {multi && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Remover o ${index + 1}º peso`}
                  onClick={() => removeRow(index)}
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
          {(rowsProblem ?? errors.weightKg?.message ?? errors.repsDone?.message) && (
            <p className="text-sm text-destructive">{rowsProblem ?? errors.weightKg?.message ?? errors.repsDone?.message}</p>
          )}
          {rows.length < MAX_LOAD_ROWS && (
            <button
              type="button"
              onClick={addRow}
              className="inline-flex w-fit items-center gap-1 rounded-sm text-sm font-medium text-primary-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary-ink"
            >
              <Plus className="size-4" />
              Registrar outro Peso / Rep
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${panelId}-sets`}>Séries feitas (opcional)</Label>
          <Input
            id={`${panelId}-sets`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            className="w-28"
            placeholder={plannedSets ? String(plannedSets) : "Ex.: 4"}
            {...register("setsDone")}
          />
          {errors.setsDone && <p className="text-sm text-destructive">{errors.setsDone.message}</p>}
          {plannedSets ? (
            <p className="text-xs text-muted-foreground">
              Em branco, valem as {plannedSets} séries previstas no treino.
            </p>
          ) : null}
        </div>
        {/* Os 4 numa linha quando cabem (cada botão do tamanho do nome); em tela estreita ou com
            fonte grande, duas colunas. A medida em rem acompanha o tamanho da fonte. */}
        <div className="@container flex flex-col gap-1.5">
          <Label id={`${panelId}-equipment`}>Equipamento (opcional)</Label>
          <div
            role="group"
            aria-labelledby={`${panelId}-equipment`}
            className="grid grid-cols-2 gap-1.5 @min-[13.5rem]:flex"
          >
            {EQUIPMENT_OPTIONS.map((option) => {
              const selected = equipment === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "outline"}
                  aria-pressed={selected}
                  className="flex-1 px-1"
                  // Tocar de novo na opção marcada desmarca (a escolha é opcional).
                  onClick={() => setEquipment(selected ? null : option.value)}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editing && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mr-auto px-2 text-destructive hover:text-destructive"
              disabled={busy !== null || isSubmitting}
              onClick={handleDelete}
            >
              <Trash2 />
              {busy === "delete" ? "Excluindo..." : "Excluir"}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className={editing ? undefined : "flex-1"}
            disabled={isSubmitting}
            onClick={() => setMode("closed")}
          >
            Cancelar
          </Button>
          <Button type="submit" className={editing ? undefined : "flex-1"} disabled={isSubmitting || busy !== null}>
            {isSubmitting ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {latest ? (
        <SummaryLine
          label={loggedToday ? "Hoje" : "Última"}
          text={strengthSummary(latest)}
          date={loggedToday ? undefined : latest.logged_at}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Ainda sem registro neste exercício.</p>
      )}
      {/* flex-wrap: em tela estreita ou com fonte grande, os botões quebram de linha em vez de
          passar da borda do card. */}
      <div className="flex flex-wrap gap-2">
        {latest && !loggedToday && (
          <Button className="flex-1" size="sm" disabled={busy !== null} onClick={repeatLast}>
            <Repeat />
            {busy === "repeat" ? "Registrando..." : "Igual à última"}
          </Button>
        )}
        {canEdit && (
          <Button
            className="flex-1"
            size="sm"
            variant="outline"
            aria-label="Editar registro de hoje"
            onClick={() => open("edit")}
          >
            <Pencil />
            Editar hoje
          </Button>
        )}
        <Button
          className={latest ? "flex-1" : "w-full"}
          size="sm"
          variant={latest ? "outline" : "default"}
          disabled={busy !== null}
          onClick={() => open("new")}
        >
          <Plus />
          Registrar
        </Button>
      </div>
    </div>
  );
}

export function CardioLogPanel({
  studentId,
  exerciseId,
  latest,
  today,
}: {
  studentId: string;
  exerciseId: string;
  latest: LoggedCardio | null;
  today?: string;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [repeating, setRepeating] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const loggedToday = !!latest && !!today && latest.logged_at === today;

  const close = useCallback(() => setOpen(false), []);
  useSinglePanel(panelId, open, close);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CardioLogFormInput, unknown, CardioLogInput>({
    resolver: lazyZodResolver<CardioLogFormInput, CardioLogInput>(() =>
      import("@/lib/validations/workout.schema").then((m) => m.cardioLogSchema)
    ),
  });

  useEffect(() => {
    if (!open || !formRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [open]);

  function openForm() {
    reset({
      durationMinutes: latest?.duration_minutes != null ? String(latest.duration_minutes) : "",
      distanceKm: latest?.distance_km != null ? String(latest.distance_km) : "",
      notes: "",
    });
    setOpen(true);
  }

  async function onSubmit(values: CardioLogInput) {
    const result = await createCardioLog(studentId, exerciseId, values);
    if (result?.error) return void toast.error(result.error);
    offerUndo("Sessão registrada.", studentId, result && "id" in result ? result.id : undefined);
    setOpen(false);
  }

  async function repeatLast() {
    if (!latest) return;
    setRepeating(true);
    const result = await createCardioLog(studentId, exerciseId, repeatCardio(latest));
    setRepeating(false);
    if (result?.error) return void toast.error(result.error);
    offerUndo(`Registrado: ${cardioSummary(latest)}`, studentId, result && "id" in result ? result.id : undefined);
  }

  if (open) {
    return (
      <form
        noValidate
        ref={formRef}
        onSubmit={handleSubmit(onSubmit)}
        aria-label="Registrar sessão de cardio"
        className="flex scroll-mb-24 flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3 animate-in fade-in-0 slide-in-from-top-2 duration-200 motion-reduce:animate-none"
      >
        <p className="text-sm font-medium">Registrar sessão</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${panelId}-min`}>Duração (min)</Label>
            <Input id={`${panelId}-min`} type="number" min={1} step={1} {...register("durationMinutes")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${panelId}-km`}>Distância (km)</Label>
            <Input id={`${panelId}-km`} type="number" min={0} step="any" {...register("distanceKm")} />
          </div>
        </div>
        {errors.durationMinutes && <p className="text-sm text-destructive">{errors.durationMinutes.message}</p>}
        {errors.distanceKm && <p className="text-sm text-destructive">{errors.distanceKm.message}</p>}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${panelId}-notes`}>Observações (opcional)</Label>
          <Input id={`${panelId}-notes`} {...register("notes")} />
          {errors.notes && <p className="text-sm text-destructive">{errors.notes.message}</p>}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" disabled={isSubmitting} onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="submit" className="flex-1" disabled={isSubmitting}>
            {isSubmitting ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {latest ? (
        <SummaryLine
          label={loggedToday ? "Hoje" : "Última"}
          text={cardioSummary(latest)}
          date={loggedToday ? undefined : latest.logged_at}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Ainda sem registro neste exercício.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {latest && !loggedToday && (
          <Button className="flex-1" size="sm" disabled={repeating} onClick={repeatLast}>
            <Repeat />
            {repeating ? "Registrando..." : "Igual à última"}
          </Button>
        )}
        <Button
          className={latest && !loggedToday ? "flex-1" : "w-full"}
          size="sm"
          variant={latest && !loggedToday ? "outline" : "default"}
          disabled={repeating}
          onClick={openForm}
        >
          <Plus />
          Registrar
        </Button>
      </div>
    </div>
  );
}
