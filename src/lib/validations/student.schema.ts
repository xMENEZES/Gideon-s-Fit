import { z } from "zod";

export const studentSettingsSchema = z
  .object({
    nickname: z.string().max(60, "No máximo 60 caracteres").optional(),
    hasWorkout: z.boolean(),
    hasDiet: z.boolean(),
  })
  .refine((data) => data.hasWorkout || data.hasDiet, {
    message: "Ative pelo menos o Treino ou a Dieta para o aluno.",
    path: ["hasWorkout"],
  });
export type StudentSettingsInput = z.infer<typeof studentSettingsSchema>;
