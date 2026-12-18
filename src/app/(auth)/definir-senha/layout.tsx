import { requireRecentEmailLink } from "@/lib/auth/require-email-link";

export default async function DefinirSenhaLayout({ children }: { children: React.ReactNode }) {
  await requireRecentEmailLink();
  return children;
}
