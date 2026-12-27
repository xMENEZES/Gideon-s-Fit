// Preferência "Conquistas minimizado" do Status, guardada neste aparelho (cookie).
export const ACHIEVEMENTS_COOKIE = "gf_conquistas";

export function achievementsOpen(value: string | undefined): boolean {
  return value !== "fechado";
}
