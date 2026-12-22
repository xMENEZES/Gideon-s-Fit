import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const GENERATE_WORKOUT_HREF = "/meu-plano/treino/gerar";

// Atalho para o assistente "Gerar meu treino" (plano próprio), na tela de montagem do treino.
export function GenerateWorkoutButton({ variant = "outline" }: { variant?: "outline" | "default" }) {
  return (
    <Button variant={variant} nativeButton={false} render={<Link href={GENERATE_WORKOUT_HREF} />}>
      <Sparkles />
      Gerar meu treino
    </Button>
  );
}
