import type { FieldValues, Resolver } from "react-hook-form";
import type { zodResolver as ZodResolverFn } from "@hookform/resolvers/zod";

type ZodSchema = Parameters<typeof ZodResolverFn>[0];

// Validação dos formulários carregada só quando é usada (no primeiro envio), e não na abertura da tela.
// O zod e o resolver somam ~45 KB de JavaScript; na tela de treino os formulários de registro só são
// enviados depois que a pessoa abre o diálogo, então não precisam vir junto com a primeira tela.
// Mesmo comportamento do zodResolver: as mensagens de erro e a conversão dos valores não mudam.
export function lazyZodResolver<TFieldValues extends FieldValues, TTransformed>(
  loadSchema: () => Promise<ZodSchema>
): Resolver<TFieldValues, unknown, TTransformed> {
  let resolver: Resolver<TFieldValues, unknown, TTransformed> | null = null;
  return async (values, context, options) => {
    if (!resolver) {
      const [{ zodResolver }, schema] = await Promise.all([import("@hookform/resolvers/zod"), loadSchema()]);
      resolver = zodResolver(schema) as unknown as Resolver<TFieldValues, unknown, TTransformed>;
    }
    return resolver(values, context, options);
  };
}
