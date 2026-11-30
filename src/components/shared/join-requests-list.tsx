"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { decideJoinRequest } from "@/lib/actions/team";
import type { OwnModules } from "@/lib/modules";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type JoinRequestItem = {
  id: string;
  name: string;
  email: string;
  // Telas que a pessoa já usa no plano próprio: sugestão para o profissional.
  modules: OwnModules;
};

export function JoinRequestsList({ requests }: { requests: JoinRequestItem[] }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approving, setApproving] = useState<JoinRequestItem | null>(null);
  const [modules, setModules] = useState<OwnModules>({ workout: true, diet: true });

  async function decide(id: string, decision: "approve" | "reject", chosen?: OwnModules) {
    setBusyId(id);
    const result = await decideJoinRequest(id, decision, chosen);
    setBusyId(null);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    setApproving(null);
    toast.success(decision === "approve" ? "Pessoa adicionada ao time." : "Solicitação recusada.");
  }

  function openApproval(request: JoinRequestItem) {
    setModules(request.modules);
    setApproving(request);
  }

  if (!requests.length) return null;

  const noneChosen = !modules.workout && !modules.diet;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Solicitações para entrar no time ({requests.length})</CardTitle>
        <CardDescription>Aprove para a pessoa passar a ser sua aluna.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {requests.map((request) => (
          <div
            key={request.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{request.name || request.email}</p>
              <p className="truncate text-sm text-muted-foreground">{request.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={busyId === request.id} onClick={() => openApproval(request)}>
                <Check className="size-4" />
                Aprovar
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === request.id}
                onClick={() => decide(request.id, "reject")}
              >
                <X className="size-4" />
                Recusar
              </Button>
            </div>
          </div>
        ))}
      </CardContent>

      <Dialog open={approving !== null} onOpenChange={(open) => !open && setApproving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aprovar {approving?.name || approving?.email}</DialogTitle>
            <DialogDescription>
              Escolha as telas que a pessoa vai ver no seu time. Já vem marcado o que ela usa hoje; você pode mudar
              depois na configuração do aluno.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Label>Telas do aluno</Label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={modules.workout}
                onCheckedChange={(c) => setModules((m) => ({ ...m, workout: c === true }))}
              />
              Prot. Treino
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={modules.diet} onCheckedChange={(c) => setModules((m) => ({ ...m, diet: c === true }))} />
              Prot. Alimentar
            </label>
            {noneChosen && (
              <p className="text-xs text-destructive">Habilite pelo menos Prot. Treino ou Prot. Alimentar.</p>
            )}
          </div>
          <DialogFooter>
            <Button
              disabled={!approving || noneChosen || busyId === approving.id}
              onClick={() => approving && decide(approving.id, "approve", modules)}
            >
              {approving && busyId === approving.id ? "Aprovando..." : "Aprovar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
