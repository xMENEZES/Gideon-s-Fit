// Selo "Último acesso" sobre o botão da forma de acesso usada da última vez neste aparelho.
export function LastLoginTag() {
  return (
    <span className="pointer-events-none absolute -top-2 right-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground shadow-sm">
      Último acesso
    </span>
  );
}
