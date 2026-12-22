import { CATEGORY_DATALIST_ID, CATEGORY_SUGGESTIONS } from "@/lib/exercise-category";

// Sugestões do campo "Tipo do treino" (o campo aceita qualquer texto).
export function CategoryDatalist() {
  return (
    <datalist id={CATEGORY_DATALIST_ID}>
      {CATEGORY_SUGGESTIONS.map((category) => (
        <option key={category} value={category} />
      ))}
    </datalist>
  );
}
