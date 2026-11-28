import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import Soon from '../components/Soon';

export default function Tickets() {
  return (
    <>
      <PageHeader title="Tickets" subtitle="Full ledger with search and filters" />
      <Card title="Ticket ledger">
        <Soon label="Ledger arrives in the next step" height="h-80" />
      </Card>
    </>
  );
}
