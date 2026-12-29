// Anotação de "refeição não feita": ela é salva sozinha quando a pessoa sai do campo (e, por
// garantia, ao sair da tela). Aqui fica a regra de quando há algo a salvar, para não gravar duas
// vezes o mesmo texto (por exemplo, sair do campo tocando em "Salvar anotação").

// Texto a salvar, ou null quando não há nada novo: igual ao já salvo ou igual ao que já está a
// caminho do servidor. Espaços nas pontas não contam. Apagar o texto também é uma mudança.
export function pendingNote(draft: string, savedNote: string | null | undefined, inFlight: string | null): string | null {
  const text = draft.trim();
  if (text === (savedNote ?? "")) return null;
  if (inFlight !== null && text === inFlight) return null;
  return text;
}
