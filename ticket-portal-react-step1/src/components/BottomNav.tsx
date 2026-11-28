import { NavLink } from 'react-router-dom';
import { NAV } from '../nav';
import { cx } from '../lib/cx';

// Mobile replacement for the side rail
export default function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed left-1/2 z-30 flex -translate-x-1/2 gap-1 rounded-full bg-rail p-1.5 shadow-[0_16px_40px_rgba(15,18,16,0.3)] md:hidden"
      style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          aria-label={label}
          className={({ isActive }) =>
            cx(
              'grid size-12 place-items-center rounded-full transition-colors',
              isActive ? 'bg-rail-active text-rail' : 'text-white/60',
            )
          }
        >
          <Icon size={20} />
        </NavLink>
      ))}
    </nav>
  );
}
