import { Upload } from 'lucide-react';
import { useReport } from '../state/ReportContext';

export default function UploadButton() {
  const { loadFile } = useReport();
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-ink/85 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-lime">
      <Upload size={16} />
      Upload report
      <input
        type="file"
        accept=".xlsx,.xls,.csv"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await loadFile(f);
          e.target.value = '';
        }}
      />
    </label>
  );
}
