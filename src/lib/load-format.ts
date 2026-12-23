// Carga mostrada na tela no padrão brasileiro: vírgula decimal ("22,5"), sem zeros sobrando.
// O banco guarda o número com ponto (22.5); o texto digitado (conjugado "10 + 12.5") fica
// como a pessoa escreveu, só com a vírgula no lugar do ponto entre dígitos.

const KG_FORMAT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

// 22.5 → "22,5"; 30 → "30"; 12.25 → "12,25".
export function formatKg(value: number): string {
  return KG_FORMAT.format(Number(value));
}

// Carga de um registro: o texto digitado quando ele diz mais que o número (conjugado), senão o número.
export function loadText(log: { weight_kg: number; weight_text?: string | null }): string {
  const text = log.weight_text?.trim();
  if (text && text !== String(log.weight_kg)) return text.replace(/(\d)\.(\d)/g, "$1,$2");
  return formatKg(log.weight_kg);
}
