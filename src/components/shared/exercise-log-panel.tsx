"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Pencil, Plus, Repeat, Trash2 } from "lucide-react";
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

// O teclado numérico do celular não tem o "+": este botão acrescenta " + " ao campo e mantém o foco.
function PlusButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Somar outro valor (exercício conjugado)"
      title="Somar outro valor (exercício conjugado)"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Plus />
    </Button>
  );
}

function SummaryLine({ label, text, date }: { label: string; text: string; date?: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      {label}: <span className="font-medium text-foreground">{text}</span>
      {date ? ` · ${formatChartDate(date)}` : null}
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
  const formRef = useRef<HTMLFormElement>(null);
  const loggedToday = !!latest && !!today && latest.logged_at === today;
  const canEdit = loggedToday && !!latest?.id;

  const close = useCallback(() => setMode("closed"), []);
  useSinglePanel(panelId, mode !== "closed", close);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoadLogFormInput, unknown, LoadLogInput>({
    // A validação (zod) só é carregada no primeiro envio: não pesa na abertura da tela de treino.
    resolver: lazyZodResolver<LoadLogFormInput, LoadLogInput>(() =>
      import("@/lib/validations/workout.schema").then((m) => m.loadLogSchema)
    ),
  });

  function open(next: Exclude<Mode, "closed">) {
    const prefill = latest ? strengthPrefill(latest) : null;
    reset({
      weightKg: prefill?.weightKg ?? "",
      repsDone: prefill?.repsDone ?? "",
      setsDone: prefill?.setsDone ?? "",
    });
    setEquipment(prefill?.equipment ?? null);
    setMode(next);
  }

  // O formulário aberto fica à vista (no celular o teclado pode cobrir o fim do card).
  useEffect(() => {
    if (mode === "closed" || !formRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [mode]);

  function addValue(field: "weightKg" | "repsDone") {
    const current = String(getValues(field) ?? "").trim();
    if (!current || current.endsWith("+")) return;
    setValue(field, `${current} + `, { shouldDirty: true });
    setFocus(field);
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
    return (
      <form
        ref={formRef}
        onSubmit={handleSubmit(onSubmit)}
        aria-label={editing ? "Editar registro de hoje" : "Registrar carga"}
        className="flex scroll-mb-24 flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3 animate-in fade-in-0 slide-in-from-top-2 duration-200 motion-reduce:animate-none"
      >
        <p className="text-sm font-medium">{editing ? "Editar registro de hoje" : "Registrar carga"}</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${panelId}-weight`}>Carga (kg)</Label>
            <div className="flex gap-1.5">
              <Input
                id={`${panelId}-weight`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ex.: 20"
                className="min-w-0"
                {...register("weightKg")}
              />
              <PlusButton onClick={() => addValue("weightKg")} />
            </div>
            {errors.weightKg && <p className="text-sm text-destructive">{errors.weightKg.message}</p>}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${panelId}-reps`}>Repetições</Label>
            <div className="flex gap-1.5">
              <Input
                id={`${panelId}-reps`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ex.: 12"
                className="min-w-0"
                {...register("repsDone")}
              />
              <PlusButton onClick={() => addValue("repsDone")} />
            </div>
            {errors.repsDone && <p className="text-sm text-destructive">{errors.repsDone.message}</p>}
          </div>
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
        <div className="flex flex-col gap-1.5">
          <Label id={`${panelId}-equipment`}>Equipamento (opcional)</Label>
          <div role="group" aria-labelledby={`${panelId}-equipment`} className="grid grid-cols-4 gap-1.5">
            {EQUIPMENT_OPTIONS.map((option) => {
              const selected = equipment === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "outline"}
                  aria-pressed={selected}
                  className="px-1"
                  // Tocar de novo na opção marcada desmarca (a escolha é opcional).
                  onClick={() => setEquipment(selected ? null : option.value)}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Exercício conjugado? Toque em + para somar outro valor, por exemplo 10 + 15.
        </p>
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
          label={loggedToday ? "Hoje" : "Última vez"}
          text={strengthSummary(latest)}
          date={loggedToday ? undefined : latest.logged_at}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Ainda sem registro neste exercício.</p>
      )}
      <div className="flex gap-2">
        {latest && !loggedToday && (
          <Button className="flex-1" size="sm" disabled={busy !== null} onClick={repeatLast}>
            <Repeat />
            {busy === "repeat" ? "Registrando..." : "Igual à última"}
          </Button>
        )}
        {canEdit && (
          <Button className="flex-1" size="sm" variant="outline" onClick={() => open("edit")}>
            <Pencil />
            Editar registro de hoje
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
          label={loggedToday ? "Hoje" : "Última vez"}
          text={cardioSummary(latest)}
          date={loggedToday ? undefined : latest.logged_at}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Ainda sem registro neste exercício.</p>
      )}
      <div className="flex gap-2">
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
