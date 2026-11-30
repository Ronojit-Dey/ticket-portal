import { useEffect, useRef, type ReactNode } from 'react';

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode; size?: 'sm' | 'lg' };

export const fieldClass =
  'w-full rounded-full border border-line bg-surface px-4 py-2.5 text-sm outline-none focus-visible:border-ink';
export const primaryBtn =
  'rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-ink/85 disabled:opacity-50';
export const ghostBtn =
  'rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:bg-surface-2';

// Native <dialog>: focus handling and Escape-to-close come built in
export default function Modal({ open, onClose, title, children, size = 'sm' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto ${size === 'lg' ? 'w-[min(94vw,680px)]' : 'w-[min(92vw,420px)]'} rounded-card bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/40`}
    >
      <div className="p-6">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="mt-4">{open ? children : null}</div>
      </div>
    </dialog>
  );
}
