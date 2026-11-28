export default function Soon({ label, height = 'h-48' }: { label: string; height?: string }) {
  return (
    <div className={`grid ${height} place-items-center rounded-2xl bg-surface-2 px-4 text-center text-sm text-muted`}>
      {label}
    </div>
  );
}
