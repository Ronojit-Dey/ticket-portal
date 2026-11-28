import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import Soon from '../components/Soon';

const KPIS = ['Total tickets', 'Open', 'Closed', 'Updated today', 'Stale'];

export default function Overview() {
  return (
    <>
      <PageHeader title="Ticket overview" subtitle="Daily executive report" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {KPIS.map((k) => (
          <Card key={k}>
            <p className="text-xs uppercase tracking-wider text-muted">{k}</p>
            <p className="mt-3 text-4xl font-semibold">--</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Status mix" subtitle="Open, closed and stale">
          <Soon label="Donut chart arrives in the next step" />
        </Card>
        <Card title="Assignee workload" subtitle="Open vs closed per owner">
          <Soon label="Bar chart arrives in the next step" />
        </Card>
        <Card title="Stale alerts" subtitle="Idle beyond the threshold">
          <Soon label="Alert list arrives in the next step" />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Ticket ledger" subtitle="Search, filter and sort" className="lg:col-span-2">
          <Soon label="Ledger arrives in the next step" height="h-64" />
        </Card>
        <Card title="Today’s pulse" subtitle="Latest forward motion">
          <Soon label="Pulse feed arrives in the next step" height="h-64" />
        </Card>
      </div>
    </>
  );
}
