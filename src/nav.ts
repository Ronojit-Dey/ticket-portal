import { CalendarRange, LayoutDashboard, ListChecks, type LucideIcon } from 'lucide-react';
import { Activity, Ticket, Rocket } from 'lucide-react';

export type NavItem = { to: string; label: string; icon: LucideIcon };

// To add a page: add an entry here and a <Route> in App.tsx.
export const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/activity', label: 'Activity', icon: CalendarRange },
    { to: '/live', label: 'Live', icon: Rocket },
  { to: '/tickets', label: 'Tickets', icon: ListChecks },
];
