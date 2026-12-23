"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteTrainerSchema, type InviteTrainerInput } from "@/lib/validations/admin.schema";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin" ? user : null;
}

export async function inviteTrainer(input: InviteTrainerInput) {
  const parsed = inviteTrainerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const caller = await requireAdmin();
  if (!caller) return { error: "Apenas o administrador pode convidar profissionais." };

  const admin = createAdminClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
    data: { role: "trainer" },
    // O template "Invite user" do Supabase monta o link como
    // {{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite (veja docs/dev/senha-e-login.md):
    // a pessoa confirma em /auth/confirm e segue para /definir-senha. O /auth/callback não aceita
    // mais tokens no fragmento.
    redirectTo: `${siteUrl}/auth/confirm`,
  });

  if (inviteError) {
    const alreadyExists =
      inviteError.status === 422 || inviteError.message?.toLowerCase().includes("already registered");
    const rateLimited =
      inviteError.status === 429 || inviteError.code === "over_email_send_rate_limit";
    return {
      error: alreadyExists
        ? "Este e-mail já está cadastrado no Gideon's."
        : rateLimited
          ? "Muitos convites enviados recentemente. Aguarde alguns minutos e tente novamente."
          : "Não foi possível enviar o convite. Tente novamente.",
    };
  }

  revalidatePath("/admin");
  return { success: true };
}

export async function deleteTrainer(trainerId: string) {
  const caller = await requireAdmin();
  if (!caller) return { error: "Apenas o administrador pode excluir profissionais." };

  if (trainerId === caller.id) return { error: "Você não pode excluir a sua própria conta nesta tela." };

  const admin = createAdminClient();

  // O alvo precisa ser mesmo um profissional: um id qualquer não pode levar outra conta junto.
  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", trainerId)
    .maybeSingle();
  if (target?.role !== "trainer") return { error: "Profissional não encontrado." };

  const { count, error: countError } = await admin
    .from("students")
    .select("id", { count: "exact", head: true })
    .eq("trainer_id", trainerId)
    // O plano próprio do profissional não é aluno (e sai junto com a conta).
    .neq("profile_id", trainerId);

  if (countError) return { error: "Não foi possível verificar os alunos deste profissional." };
  if (count && count > 0) {
    return { error: "Remova os alunos deste profissional antes de excluí-lo." };
  }

  const { error } = await admin.auth.admin.deleteUser(trainerId);
  if (error) return { error: "Não foi possível excluir o profissional." };

  revalidatePath("/admin");
  return { success: true };
}

export async function adminDeleteStudent(studentId: string) {
  const caller = await requireAdmin();
  if (!caller) return { error: "Apenas o administrador pode excluir contas de aluno nesta tela." };

  const admin = createAdminClient();
  const { data: student, error: findError } = await admin
    .from("students")
    .select("profile_id, trainer_id")
    .eq("id", studentId)
    .single();

  if (findError || !student) return { error: "Aluno não encontrado." };
  if (student.profile_id === caller.id) {
    return { error: "Você não pode excluir a sua própria conta nesta tela." };
  }
  // A linha do plano próprio (trainer_id = profile_id) não é aluno: é o profissional ou o Usuário
  // Padrão. E só conta de aluno sai por aqui; profissional sai por "Remover profissional", com as
  // travas dele (BAIXO-04 da revisão de 18/12/2026).
  if (student.trainer_id === student.profile_id) return { error: "Aluno não encontrado." };
  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", student.profile_id)
    .maybeSingle();
  if (target?.role !== "student") return { error: "Só contas de aluno podem ser excluídas nesta tela." };

  const { error } = await admin.auth.admin.deleteUser(student.profile_id);
  if (error) return { error: "Não foi possível excluir o aluno." };

  revalidatePath(`/admin/profissionais/${student.trainer_id}`);
  revalidatePath("/admin");
  return { success: true };
}
