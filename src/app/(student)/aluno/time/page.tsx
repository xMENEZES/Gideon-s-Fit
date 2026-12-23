import { LeaveTeamButton } from "@/components/shared/leave-team-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AlunoTimePage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Seu time</CardTitle>
        <CardDescription>
          Você faz parte do time do seu profissional, que monta e acompanha os seus protocolos.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Para sair do time e manter a sua conta, use o botão abaixo. Os protocolos montados pelo
          profissional, incluindo o histórico, serão apagados, e o seu plano próprio voltará a ficar disponível.
        </p>
        <div>
          <LeaveTeamButton />
        </div>
      </CardContent>
    </Card>
  );
}
