/** Lo que no hace falta ver siempre: se abre ahí mismo al tocarlo. */
export function More({ label, open, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="more" open={open}>
      <summary>{label}</summary>
      {children}
    </details>
  );
}
