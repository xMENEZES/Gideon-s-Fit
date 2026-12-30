"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { clearMealLog, saveMealLog } from "@/lib/actions/meal-logs";
import { pendingNote } from "@/lib/meal-note";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MealCard, type MealWithOptions } from "@/components/shared/meal-card";

export type MealLogValue = { done: boolean; note: string | null };

// Estado e ações do registro de uma refeição em um dia. Tocar de novo no botão já marcado
// desfaz o registro. A tela muda NA HORA (otimista); se o servidor recusar, volta ao que era e
// mostra o motivo. `onSaved` avisa quando o servidor já gravou. A anotação de "Não fiz" é salva
// sozinha ao sair do campo e, se a pessoa sair da tela antes, ao desmontar.
function useMealLog({
  mealId,
  date,
  value,
  onChange,
  onSaved,
}: {
  mealId: string;
  date: string;
  value: MealLogValue | null;
  onChange: (value: MealLogValue | null) => void;
  onSaved?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  // Transição própria da anotação: salvar ao sair do campo não pode desativar ✓/✕ (o toque que
  // tirou o foco do campo precisa chegar ao botão).
  const [notePending, startNoteTransition] = useTransition();
  const [draft, setDraft] = useState(value?.note ?? "");
  // Muda a cada toque em ✓/✕: a resposta de uma anotação enviada antes não desfaz o toque.
  const versionRef = useRef(0);
  // Texto de anotação já a caminho do servidor (evita gravar duas vezes o mesmo texto).
  const inFlightRef = useRef<string | null>(null);
  const latestRef = useRef({ draft, value });
  useEffect(() => {
    latestRef.current = { draft, value };
  });

  // Saiu da tela com a anotação digitada e não salva: salva sem esperar resposta.
  useEffect(() => {
    return () => {
      const { draft: text, value: current } = latestRef.current;
      if (current?.done !== false) return;
      const note = pendingNote(text, current.note, inFlightRef.current);
      if (note !== null) void saveMealLog(mealId, date, false, note);
    };
  }, [mealId, date]);

  function toggle(done: boolean) {
    versionRef.current += 1;
    const previous = value;
    const clearing = value?.done === done;
    onChange(clearing ? null : { done, note: null });
    setDraft("");
    startTransition(async () => {
      const result = clearing ? await clearMealLog(mealId, date) : await saveMealLog(mealId, date, done);
      if (result?.error) {
        toast.error(result.error);
        onChange(previous);
        setDraft(previous?.note ?? "");
        return;
      }
      onSaved?.();
    });
  }

  function saveNote() {
    if (value?.done !== false) return;
    const note = pendingNote(draft, value.note, inFlightRef.current);
    if (note === null) return;
    inFlightRef.current = note;
    const version = versionRef.current;
    startNoteTransition(async () => {
      const result = await saveMealLog(mealId, date, false, note);
      inFlightRef.current = null;
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      if (versionRef.current !== version) return;
      onChange({ done: false, note: result.note ?? null });
      toast.success("Anotação salva.");
    });
  }

  return { pending, notePending, draft, setDraft, toggle, saveNote, noteChanged: (value?.note ?? "") !== draft.trim() };
}

type MealLog = ReturnType<typeof useMealLog>;

// Botão redondo próprio (e não o Button "outline"): no tema escuro o outline força o próprio
// fundo e borda e apagaria o preenchimento do botão marcado.
// O botão inteiro (círculo + texto "Fiz"/"Não fiz" embaixo) é a área de toque; o círculo leva a
// cor e o anel de foco.
const TAP =
  "group flex shrink-0 flex-col items-center gap-1 outline-none disabled:pointer-events-none disabled:opacity-50";
const ROUND =
  "inline-flex size-11 items-center justify-center rounded-full border-2 transition-colors group-focus-visible:ring-3 group-focus-visible:ring-ring/50";
const CAPTION = "text-xs leading-none text-muted-foreground";

// Dois botões redondos: ✓ (fiz) e ✕ (não fiz), com o texto visível embaixo. Marcado = preenchido;
// tocar de novo desfaz.
function MealLogButtons({
  log,
  value,
  mealName,
  disabled = false,
}: {
  log: MealLog;
  value: MealLogValue | null;
  mealName: string;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={`Registro de ${mealName}`} className="flex items-start gap-2">
      <button
        type="button"
        className={TAP}
        disabled={log.pending || disabled}
        onClick={() => log.toggle(true)}
        aria-pressed={value?.done === true}
        title={value?.done === true ? "Feita (toque para desfazer)" : "Marcar como feita"}
      >
        <span
          className={cn(
            ROUND,
            value?.done === true
              ? "border-primary-ink bg-primary text-primary-foreground"
              : "border-border text-muted-foreground group-hover:border-primary-ink group-hover:text-primary-ink"
          )}
        >
          <Check className="size-5" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className={CAPTION}>Fiz</span>
      </button>
      <button
        type="button"
        className={TAP}
        disabled={log.pending || disabled}
        onClick={() => log.toggle(false)}
        aria-pressed={value?.done === false}
        title={value?.done === false ? "Não feita (toque para desfazer)" : "Marcar como não feita"}
      >
        <span
          className={cn(
            ROUND,
            value?.done === false
              ? "border-destructive bg-destructive text-white"
              : "border-border text-muted-foreground group-hover:border-destructive group-hover:text-destructive"
          )}
        >
          <X className="size-5" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className={CAPTION}>Não fiz</span>
      </button>
    </div>
  );
}

// Anotação opcional (por que não conseguiu seguir a refeição): só aparece com "Não fiz".
function MealLogNote({ log }: { log: MealLog }) {
  return (
    <div className="flex flex-col gap-2">
      <Textarea
        value={log.draft}
        onChange={(e) => log.setDraft(e.target.value)}
        onBlur={log.saveNote}
        maxLength={500}
        rows={2}
        placeholder="Por que não conseguiu seguir a refeição? (opcional)"
      />
      {log.noteChanged && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-end"
          disabled={log.notePending}
          onClick={log.saveNote}
        >
          Salvar anotação
        </Button>
      )}
    </div>
  );
}

// Estado da refeição na barra recolhida.
function MealStatusBadge({ value }: { value: MealLogValue }) {
  return value.done ? (
    <Badge className="gap-1 bg-primary/15 font-normal text-primary-ink">
      <Check className="size-3" strokeWidth={3} />
      Feita
    </Badge>
  ) : (
    <Badge className="gap-1 bg-destructive/15 font-normal text-destructive">
      <X className="size-3" strokeWidth={3} />
      Não feita
    </Badge>
  );
}

// Cartão da refeição com o registro do dia. Na tela diária (sem edição) os ícones ficam no
// canto do cabeçalho, junto ao nome da refeição, e com registro o cartão pode ficar recolhido
// (`collapsed`) para ocupar menos tela; na tela de edição o cabeçalho já tem os botões de
// editar, então os ícones ficam em uma linha própria no pé do cartão e nada é recolhido.
export function TrackedMealCard({
  meal,
  studentId,
  editable,
  date,
  value,
  onChange,
  onSaved,
  disabled = false,
  collapsed = false,
  onToggleCollapsed,
}: {
  meal: MealWithOptions;
  studentId: string;
  editable: boolean;
  date: string;
  value: MealLogValue | null;
  onChange: (value: MealLogValue | null) => void;
  // O servidor gravou o registro (a tela já tinha mudado).
  onSaved?: () => void;
  // Fora do período do protocolo (ainda não começou): os ícones ficam desativados.
  disabled?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  const log = useMealLog({ mealId: meal.id, date, value, onChange, onSaved });
  const buttons = <MealLogButtons log={log} value={value} mealName={meal.name} disabled={disabled} />;
  const note = value?.done === false ? <MealLogNote log={log} /> : null;

  if (editable) {
    return (
      <MealCard
        meal={meal}
        studentId={studentId}
        editable
        tracking={
          <div className="flex flex-col gap-3">
            {buttons}
            {note}
          </div>
        }
      />
    );
  }
  // Só dá para recolher/expandir uma refeição que já tem registro.
  const collapsible =
    value && onToggleCollapsed
      ? { collapsed, onToggle: onToggleCollapsed, status: <MealStatusBadge value={value} /> }
      : undefined;
  return (
    <MealCard
      meal={meal}
      studentId={studentId}
      editable={false}
      headerAction={buttons}
      tracking={note}
      collapsible={collapsible}
    />
  );
}
