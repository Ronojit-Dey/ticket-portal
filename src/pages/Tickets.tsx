import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import ReportActions from '../components/ReportActions';
import RangeTabs from '../components/RangeTabs';
import Notice from '../components/Notice';
import Ledger from '../components/Ledger';
import { useReport } from '../state/ReportContext';

export default function Tickets() {
  const { source } = useReport();
  return (
    <>
      <PageHeader title="Tickets" subtitle="Full ledger with search and filters" actions={<ReportActions />} />
      <Notice />
      {!source ? (
        <Card className="py-16 text-center text-sm text-muted">Upload a report on the Overview page or here to see tickets.</Card>
      ) : (
        <>
          <div className="mb-4 flex justify-end">
            <RangeTabs />
          </div>
          <Ledger />
        </>
      )}
    </>
  );
}
