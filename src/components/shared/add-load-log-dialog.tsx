"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Pencil, Plus, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import type { LoadLogInput, LoadLogFormInput } from "@/lib/validations/workout.schema";
import { lazyZodResolver } from "@/lib/lazy-zod-resolver";
import { createLoadLog, deleteLoadLog, updateLoadLog } from "@/lib/actions/workouts";
import { formatChartDate } from "@/lib/load-chart-data";
import { EQUIPMENT_OPTIONS, type LoadEquipment } from "@/lib/equipment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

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

export function AddLoadLogDialog({
  studentId,
  exerciseId,
  plannedSets,
  defaultEquipment,
  editing,
}: {
  studentId: string;
  exerciseId: string;
  // Séries definidas no exercício: valem quando o aluno deixa "Séries feitas" em branco.
  plannedSets?: number | null;
  // Última escolha de equipamento desse exercício: já vem marcada ao abrir.
  defaultEquipment?: LoadEquipment | null;
  // Edição de um registro já feito (histórico): o formulário abre com os valores dele. A data não muda.
  editing?: {
    logId: string;
    date: string;
    weight: string;
    reps: string;
    sets: number | null;
    equipment: LoadEquipment | null;
  };
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const initialEquipment = editing ? editing.equipment : (defaultEquipment ?? null);
  const [equipment, setEquipment] = useState<LoadEquipment | null>(initialEquipment);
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

  function addValue(field: "weightKg" | "repsDone") {
    const current = String(getValues(field) ?? "").trim();
    if (!current || current.endsWith("+")) return;
    setValue(field, `${current} + `, { shouldDirty: true });
    setFocus(field);
  }

  async function onSubmit(values: LoadLogInput) {
    const payload = { ...values, equipment: equipment ?? undefined };
    const result = editing
      ? await updateLoadLog(studentId, editing.logId, payload)
      : await createLoadLog(studentId, exerciseId, payload);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    reset();
    setOpen(false);
  }

  // Na edição: apaga o registro (com confirmação). O resultado do dia é recalculado pelo banco.
  async function handleDelete() {
    if (!editing) return;
    if (!window.confirm(`Excluir o registro de ${formatChartDate(editing.date)}? Esta ação não pode ser desfeita.`)) return;
    setDeleting(true);
    const result = await deleteLoadLog(studentId, editing.logId);
    setDeleting(false);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Registro excluído.");
    setOpen(false);
  }

  function onOpenChange(next: boolean) {
    // Ao abrir, volta para a última escolha salva (a tela já foi atualizada com o último registro).
    // Na edição, o formulário começa com os valores do registro (vírgula como separador decimal).
    if (next) {
      setEquipment(initialEquipment);
      if (editing) {
        reset({
          weightKg: editing.weight.replace(/(\d)\.(\d)/g, "$1,$2"),
          repsDone: editing.reps,
          setsDone: editing.sets != null ? String(editing.sets) : "",
        });
      }
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {editing ? (
        // Lápis dentro do balão da carga atual (o balão é montado no cartão do exercício).
        <DialogTrigger
          render={
            <button
              type="button"
              className="flex h-full cursor-pointer items-center border-l border-primary-foreground/30 pl-1.5 pr-2 hover:bg-primary-foreground/15"
            />
          }
          aria-label={`Editar o registro de ${formatChartDate(editing.date)}`}
          title="Editar o último registro"
        >
          <Pencil className="size-3" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="ghost" size="sm" />}>
          <TrendingUp />
          Registrar carga
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? `Editar registro de ${formatChartDate(editing.date)}` : "Registrar carga"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="setsDone">Séries feitas (opcional)</Label>
            <Input
              id="setsDone"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={plannedSets ? `${plannedSets} (definidas no treino)` : "Ex.: 4"}
              {...register("setsDone")}
            />
            {errors.setsDone && (
              <p className="text-sm text-destructive">{errors.setsDone.message}</p>
            )}
            {plannedSets ? (
              <p className="text-xs text-muted-foreground">
                Se ficar em branco, serão consideradas as {plannedSets} séries previstas no treino.
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="weightKg">Carga (kg)</Label>
              <div className="flex gap-1.5">
                <Input
                  id="weightKg"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Ex.: 20"
                  className="min-w-0"
                  {...register("weightKg")}
                />
                <PlusButton onClick={() => addValue("weightKg")} />
              </div>
              {errors.weightKg && (
                <p className="text-sm text-destructive">{errors.weightKg.message}</p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="repsDone">Repetições feitas</Label>
              <div className="flex gap-1.5">
                <Input
                  id="repsDone"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ex.: 12"
                  className="min-w-0"
                  {...register("repsDone")}
                />
                <PlusButton onClick={() => addValue("repsDone")} />
              </div>
              {errors.repsDone && (
                <p className="text-sm text-destructive">{errors.repsDone.message}</p>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Exercício conjugado? Toque em + para somar outro valor, por exemplo 10 + 15.
          </p>
          <div className="flex flex-col gap-2">
            <Label id="equipment-label">Equipamento utilizado (opcional)</Label>
            <div role="group" aria-labelledby="equipment-label" className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {EQUIPMENT_OPTIONS.map((option) => {
                const selected = equipment === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={selected ? "default" : "outline"}
                    aria-pressed={selected}
                    className="px-1 sm:px-2.5"
                    // Tocar de novo na opção marcada desmarca (a escolha é opcional).
                    onClick={() => setEquipment(selected ? null : option.value)}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </div>
          <DialogFooter className={editing ? "sm:justify-between" : undefined}>
            {editing && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={deleting || isSubmitting}
                onClick={handleDelete}
              >
                <Trash2 />
                {deleting ? "Excluindo..." : "Excluir registro"}
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting || deleting}>
              {isSubmitting ? "Salvando..." : editing ? "Salvar alterações" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
