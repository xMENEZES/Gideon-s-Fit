import "server-only";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";
import { ONBOARDING_PATH, roleHome } from "@/lib/auth/roles";

// Barreira de administrador para as PÁGINAS de /admin. A checagem do layout não basta: no App Router
// o layout e a página renderizam em paralelo, então uma página que lê com service_role já teria
// lido e serializado os dados no payload RSC quando o redirect do layout chegasse (CRÍTICO-01 da
// revisão de 18/12/2026). Chamar na primeira linha da página, antes de qualquer createAdminClient().
// getProfile() é memoizado por requisição: reaproveita a consulta que o layout já faz.
export async function requireAdminPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect(ONBOARDING_PATH);
  if (profile.role !== "admin") redirect(roleHome(profile.role));
  return profile;
}
