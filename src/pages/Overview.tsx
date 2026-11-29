import { useMemo } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import UploadButton from '../components/UploadButton';
import ReportActions from '../components/ReportActions';
import RangeTabs from '../components/RangeTabs';
import Notice from '../components/Notice';
import Kpis from '../components/Kpis';
import DonutChart from '../components/DonutChart';
import WorkloadBars from '../components/WorkloadBars';
import StaleAlerts from '../components/StaleAlerts';
import Ledger from '../components/Ledger';
import Pulse from '../components/Pulse';
import { useReport } from '../state/ReportContext';
import { summarize, workload } from '../lib/report';

function reportDate(day?: string) {
  const d = day ? new Date(`${day}T00:00:00`) : new Date();
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Overview() {
  const { source, rows, now, staleDays } = useReport();
  const s = useMemo(() => summarize(rows, now, staleDays), [rows, now, staleDays]);
  const bars = useMemo(() => workload(rows), [rows]);

  return (
    <>
      <PageHeader title="Ticket overview" subtitle="Daily executive report" actions={<ReportActions />} />
      <Notice />

      {!source ? (
        <Card className="py-20 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-surface-2">
            <FileSpreadsheet size={24} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">No report loaded</h2>
          <p className="mx-auto mb-6 mt-1 max-w-sm text-sm text-muted">
            Upload today’s .xlsx report made by the scraper to see the dashboard.
          </p>
          <UploadButton />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {reportDate(source.day)} · {source.name}
            </p>
            <RangeTabs />
          </div>

          <Kpis />

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card title="Status mix" subtitle="Tap a slice to focus it">
              <DonutChart
                slices={[
                  { key: 'open', label: 'Open', value: s.active, color: 'var(--color-ink)' },
                  { key: 'stale', label: 'Stale', value: s.stale, color: 'var(--color-ember)' },
                  { key: 'closed', label: 'Closed', value: s.closed, color: 'var(--color-lime)' },
                ]}
              />
            </Card>
            <Card title="Assignee workload" subtitle="Tickets per owner, open vs closed">
              <WorkloadBars rows={bars} />
            </Card>
            <StaleAlerts />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Ledger limit={8} />
            </div>
            <Pulse />
          </div>
        </>
      )}
    </>
  );
}
