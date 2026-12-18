import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '../lib/cx';

type Props = { text: string; lines?: number; className?: string };

/** Clamps long text to a few lines and shows a Show more / Show less toggle only when text is actually cut. */
export default function ExpandableText({ text, lines = 2, className }: Props) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => setOpen(false), [text]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (!open) setClipped(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, lines, open]);

  return (
    <div className={className}>
      <p
        ref={ref}
        className="whitespace-pre-line break-words"
        style={
          open
            ? undefined
            : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
        }
      >
        {text}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className={cx('mt-1 text-xs font-semibold text-ink underline underline-offset-2 hover:opacity-70')}
        >
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
