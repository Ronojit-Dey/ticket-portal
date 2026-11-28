import { Fragment } from 'react';
import PageHeader from '../components/PageHeader';
import Card from '../components/Card';
import { cx } from '../lib/cx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekend = (d: string) => d === 'Sat' || d === 'Sun';

export default function Activity() {
  return (
    <>
      <PageHeader title="Activity" subtitle="Who worked on what, day by day" />
      <Card title="Weekly timeline" subtitle="Layout preview only. Real activity data comes in a later step.">
        <div className="overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-[170px_repeat(7,1fr)] gap-1.5">
            <div />
            {DAYS.map((d) => (
              <div
                key={d}
                className={cx(
                  'rounded-xl bg-surface-2 py-2 text-center text-xs font-medium',
                  weekend(d) && 'text-muted',
                )}
              >
                {d}
              </div>
            ))}
            {[1, 2, 3, 4].map((n) => (
              <Fragment key={n}>
                <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-2">
                  <div className="size-9 rounded-full bg-line" />
                  <div>
                    <div className="h-2.5 w-20 rounded bg-line" />
                    <div className="mt-1.5 h-2 w-14 rounded bg-line/70" />
                  </div>
                </div>
                {DAYS.map((d) => (
                  <div key={d} className={cx('h-14 rounded-xl bg-surface-2/60', weekend(d) && 'hatch bg-surface-2')} />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}
