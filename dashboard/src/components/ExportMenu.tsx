import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ImageDown, Printer } from 'lucide-react';
import { canCopyImage, copyCanvas, downloadCanvas, printCanvas } from '../exportImage';

/**
 * A small button that saves a chart or the map as a PNG, copies it (to paste into slides or a document), or prints it.
 * `make` draws the picture when asked; `variant` 'map' styles the button like the map's own panels.
 */
export default function ExportMenu({ title, make, variant = 'card' }: {
  title: string;
  make: () => Promise<HTMLCanvasElement>;
  variant?: 'card' | 'map';
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const run = async (what: 'download' | 'copy' | 'print') => {
    setBusy(true);
    setError(null);
    try {
      const canvas = await make();
      if (what === 'download') await downloadCanvas(canvas, title);
      else if (what === 'copy') await copyCanvas(canvas);
      else printCanvas(canvas, title);
      setDone(what === 'copy' ? 'Copied' : what === 'download' ? 'Saved' : null);
      setTimeout(() => setDone(null), 1800);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink2 hover:bg-[var(--line)] hover:text-ink disabled:opacity-50';
  const button = variant === 'map'
    ? 'grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-ink2 shadow-lg hover:text-ink'
    : 'grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink';

  return (
    <div ref={ref} className="relative shrink-0 print:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        aria-label={`Export ${title} as an image`} title={done ?? 'Export as image'} className={button}>
        {done ? <Check size={15} className="text-emerald-600" aria-hidden /> : <ImageDown size={15} aria-hidden />}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-1.5 w-44 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-lg">
          <button role="menuitem" type="button" disabled={busy} onClick={() => void run('download')} className={item}>
            <Download size={14} aria-hidden /> {busy ? 'Drawing…' : 'Download PNG'}
          </button>
          {canCopyImage() && (
            <button role="menuitem" type="button" disabled={busy} onClick={() => void run('copy')} className={item}>
              <Copy size={14} aria-hidden /> Copy image
            </button>
          )}
          <button role="menuitem" type="button" disabled={busy} onClick={() => void run('print')} className={item}>
            <Printer size={14} aria-hidden /> Print
          </button>
          {error && <p role="alert" className="px-3 py-1.5 text-xs text-[var(--deficit)]">{error}</p>}
        </div>
      )}
    </div>
  );
}
