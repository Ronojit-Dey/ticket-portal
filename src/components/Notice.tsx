import { X } from 'lucide-react';
import { useReport } from '../state/ReportContext';
import { cx } from '../lib/cx';

export default function Notice() {
  const { notice, setNotice } = useReport();
  if (!notice) return null;
  return (
    <div
      role={notice.kind === 'error' ? 'alert' : 'status'}
      className={cx(
        'mb-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm',
        notice.kind === 'error' ? 'bg-[#ffe9e2] text-[#9a2a0c]' : 'bg-[#eef8c8] text-[#3d4a06]',
      )}
    >
      <span>{notice.text}</span>
      <button aria-label="Dismiss" onClick={() => setNotice(null)} className="shrink-0 opacity-70 hover:opacity-100">
        <X size={16} />
      </button>
    </div>
  );
}
