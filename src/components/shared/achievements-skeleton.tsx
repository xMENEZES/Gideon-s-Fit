// Espaço reservado enquanto as conquistas carregam: mesmo formato do conteúdo, para o calendário
// não ser empurrado quando os dados chegam.
export function AchievementsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="-mt-2 h-4 w-1/2 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-[70px] animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}
