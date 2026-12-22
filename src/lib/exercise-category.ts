// Tipo do treino do exercício (exercises.category, 0044): texto livre, só uma etiqueta mostrada no
// cartão. O jeito de registrar é outra coisa (`kind`: séries e repetições, ou tempo e distância).
// A lista abaixo são só sugestões no formulário, na revisão da importação e no modelo de planilha:
// qualquer outro texto de até 40 caracteres é aceito.
export const CATEGORY_MAX = 40;

export const CATEGORY_SUGGESTIONS = [
  "Força",
  "Hipertrofia",
  "Resistência",
  "Funcional",
  "Cardio",
  "HIIT",
  "Core",
  "Pliometria",
  "Mobilidade",
  "Alongamento",
] as const;

export const CATEGORY_DATALIST_ID = "exercise-category-suggestions";
