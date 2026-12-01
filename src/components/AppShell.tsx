import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import { usePersistentState } from '../hooks/usePersistentState';
import { cx } from '../lib/cx';

export default function AppShell() {
  const [pinned, setPinned] = usePersistentState<boolean>('tc_nav_pinned', false);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Sidebar pinned={pinned} onTogglePin={() => setPinned((v) => !v)} />
      <BottomNav />
      <main
        className={cx(
          'px-4 pb-28 pt-6 transition-[padding] duration-300 md:pb-10 md:pr-8 md:pt-8',
          pinned ? 'md:pl-[272px]' : 'md:pl-[112px]',
        )}
      >
        <Outlet />
      </main>
    </div>
  );
}
