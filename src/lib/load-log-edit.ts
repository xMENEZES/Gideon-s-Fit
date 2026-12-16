// Quais registros de carga ainda podem ser corrigidos ou apagados: só os do ÚLTIMO TREINO daquele
// exercício (o dia mais recente em que ele foi registrado). O histórico mais antigo fica só para
// consulta. A mesma regra vale na tela (lápis e lixeira) e no servidor (updateLoadLog/deleteLoadLog).
export function lastLoggedDate(logs: { logged_at: string }[]): string | null {
  let last: string | null = null;
  for (const log of logs) if (last === null || log.logged_at > last) last = log.logged_at;
  return last;
}

export function canChangeLog(log: { logged_at: string }, logs: { logged_at: string }[]): boolean {
  return log.logged_at === lastLoggedDate(logs);
}
