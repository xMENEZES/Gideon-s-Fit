import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";

// "Entrar no time" é só do Usuário Padrão; o profissional que usa o plano próprio não entra em time.
export default async function EntrarNoTimeLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (profile?.role !== "standard") redirect("/meu-plano/status");
  return children;
}
