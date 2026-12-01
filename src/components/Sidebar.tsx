import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Pin, PinOff, Ticket, UserRound } from 'lucide-react';
import { NAV } from '../nav';
import { cx } from '../lib/cx';

type Props = { pinned: boolean; onTogglePin: () => void };

const base =
  'group relative flex h-12 w-full items-center gap-3 rounded-2xl px-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-lime';

function Label({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        'whitespace-nowrap text-sm font-medium transition-opacity duration-200',
        show ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      {children}
    </span>
  );
}

// Tooltip shown only while the rail is collapsed
function Tip({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null;
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-rail px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

export default function Sidebar({ pinned, onTogglePin }: Props) {
  return (
    <aside
      aria-label="Primary"
      className={cx(
        'fixed bottom-4 left-4 top-4 z-30 hidden flex-col rounded-[28px] bg-rail p-2.5 text-white shadow-[0_20px_50px_rgba(15,18,16,0.25)] transition-[width] duration-300 md:flex',
        pinned ? 'w-[232px]' : 'w-[72px]',
      )}
    >
      <div className="flex h-12 items-center gap-3 px-0.5">
        <div className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-rail">
          <Ticket size={20} />
        </div>
        <Label show={pinned}>Ticket Command</Label>
      </div>

      <button
        type="button"
        onClick={onTogglePin}
        aria-pressed={pinned}
        aria-label={pinned ? 'Collapse sidebar' : 'Keep sidebar expanded'}
        className={cx(base, 'mt-3 text-white/60 hover:bg-white/10 hover:text-white')}
      >
        {pinned ? <PinOff size={20} className="shrink-0" /> : <Pin size={20} className="shrink-0" />}
        <Label show={pinned}>Collapse</Label>
        <Tip show={!pinned}>Keep expanded</Tip>
      </button>

      <nav className="mt-3 flex flex-col gap-1.5">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            aria-label={label}
            className={({ isActive }) =>
              cx(
                base,
                isActive ? 'bg-rail-active text-rail' : 'text-white/60 hover:bg-white/10 hover:text-white',
              )
            }
          >
            <Icon size={20} className="shrink-0" />
            <Label show={pinned}>{label}</Label>
            <Tip show={!pinned}>{label}</Tip>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex h-12 items-center px-0.5">
        <div className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-white/70">
          <UserRound size={20} />
        </div>
      </div>
    </aside>
  );
}
