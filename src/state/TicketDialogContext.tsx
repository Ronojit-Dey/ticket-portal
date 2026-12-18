import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import Modal from '../components/Modal';
import { initials, relTime } from '../lib/report';
import { cx } from '../lib/cx';
import type { Ticket } from '../lib/types';
import { useReport } from './ReportContext';

const Ctx = createContext<(t: Ticket) => void>(() => {});
export const useTicketDialog = () => useContext(Ctx);

const when = (iso: string) =>
  iso
    ? `${new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`
    : 'Unknown';

/** One shared "full ticket details" dialog that any component can open. */
export function TicketDialogProvider({ children }: { children: ReactNode }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const { now } = useReport();
  const open = useCallback((t: Ticket) => setTicket(t), []);

  return (
    <Ctx.Provider value={open}>
      {children}
      <Modal
        open={ticket !== null}
        onClose={() => setTicket(null)}
        title={ticket ? `#${ticket.ticketNo} ${ticket.description}` : ''}
        size="lg"
      >
        {ticket && (
          <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={cx(
                  'rounded-full px-2.5 py-1 font-medium',
                  ticket.status === 'Closed' ? 'bg-surface-2 text-muted' : 'bg-ink text-white',
                )}
              >
                {ticket.status}
              </span>
              <span
                className={cx(
                  'rounded-full px-2.5 py-1 font-medium',
                  /^new/i.test(ticket.todayStatus) ? 'bg-lime text-ink' : 'bg-surface-2 text-muted',
                )}
              >
                {ticket.todayStatus || '-'}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-surface-2 py-1 pl-1 pr-3 font-medium">
                <span className="grid size-6 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
                  {initials(ticket.assignee)}
                </span>
                {ticket.assignee}
              </span>
            </div>

            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Summary</h3>
              <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed">
                {ticket.progress || 'No summary yet.'}
              </p>
            </section>

            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">Last updated</dt>
                <dd className="mt-1">
                  {when(ticket.lastUpdated)} <span className="text-muted">({relTime(ticket, now)})</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">Report date</dt>
                <dd className="mt-1">{ticket.date || '-'}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </Ctx.Provider>
  );
}
