import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";

// /conta continua valendo (links antigos, atalhos e a proteção de rotas): leva para a primeira
// opção de Configurações. O administrador não tem "Informações de Perfil".
export default async function ContaPage() {
  const profile = await getProfile();
  redirect(profile?.role === "admin" ? "/conta/informacoes" : "/conta/dados");
}
