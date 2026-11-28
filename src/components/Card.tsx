import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

type Props = { title?: string; subtitle?: string; action?: ReactNode; className?: string; children?: ReactNode };

export default function Card({ title, subtitle, action, className, children }: Props) {
  return (
    <section
      className={cx(
        'rounded-card bg-surface p-5 shadow-[0_1px_2px_rgba(16,19,17,0.04),0_12px_32px_rgba(16,19,17,0.06)]',
        className,
      )}
    >
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold leading-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
