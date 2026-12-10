/**
 * Charts and the map as images for reports and slides: the RSA logo, a title, a subtitle and the scope (level, area,
 * year) above the picture, an optional legend below it, and a footer with the source and the export date. Drawn on a
 * canvas at twice the screen size, in the page's colours (the light theme gives a white background).
 */
import rsaLogo from './site/assets/rsa-logo.png';
import rsaLogoDark from './site/assets/rsa-logo-dark.png';

export interface LegendRow {
  color: string;
  label: string;
  shape?: 'square' | 'dot';
}

export interface Legend {
  title?: string;
  items: LegendRow[];
  note?: string;
}

export interface ImageParts {
  title: string;
  subtitle?: string;
  /** What the picture covers: "Pre-Primary · Gasabo district · 2026 actual". */
  scope?: string;
  /** The pictures, stacked, each with its size in CSS pixels. */
  images: { image: CanvasImageSource; width: number; height: number }[];
  legend?: Legend;
}

const SCALE = 2;
const PAD = 24;
const LOGO_H = 34;
const GAP = 12; // between stacked pictures

/** The page's card, text and muted colours, and its font, as the current theme has them. */
function pageColours() {
  const root = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  return {
    bg: v('--surface', '#ffffff'),
    ink: v('--ink', '#0b0b0b'),
    ink2: v('--ink-2', '#52514e'),
    muted: v('--muted', '#898781'),
    line: v('--line', 'rgba(11,11,11,0.1)'),
    dark: document.documentElement.dataset.theme === 'dark',
    font: getComputedStyle(document.body).fontFamily || 'sans-serif',
  };
}

/** Words of `text` in lines no wider than `max`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function footerText(date = new Date()): string {
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `School Demand & Demographics · Rwanda Space Agency · data: MINEDUC, NISR · exported ${day}`;
}

/** A card subtitle without its "click a bar…" instructions, which mean nothing on a picture. */
export function stripClicks(text: string | undefined): string | undefined {
  const out = text?.replace(/\s*(·\s*)?[^.·;]*\bclick\b[^.·]*\.?/gi, '').replace(/[;·]\s*$/, '').trim();
  return out || undefined;
}

/** Loads an image from a URL (an SVG or PNG data or blob URL, or a bundled asset). */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not draw the picture'));
    img.src = src;
  });
}

/** The finished picture: logo, title, subtitle, scope, pictures, legend and footer. */
export async function composeImage(parts: ImageParts): Promise<HTMLCanvasElement> {
  const c = pageColours();
  const logo = await loadImage(c.dark ? rsaLogoDark : rsaLogo).catch(() => null);
  const logoW = logo ? (logo.naturalWidth / logo.naturalHeight) * LOGO_H : 0;

  const widest = Math.max(...parts.images.map((p) => p.width), 0);
  const width = Math.max(widest, 520) + PAD * 2;
  const inner = width - PAD * 2;
  const textW = inner - (logo ? logoW + 16 : 0); // the title runs beside the logo
  const measure = document.createElement('canvas').getContext('2d')!;

  measure.font = `600 17px ${c.font}`;
  const titleLines = wrap(measure, parts.title, textW);
  measure.font = `12.5px ${c.font}`;
  const subLines = parts.subtitle ? wrap(measure, parts.subtitle, textW) : [];
  measure.font = `500 12px ${c.font}`;
  const scopeLines = parts.scope ? wrap(measure, parts.scope, textW) : [];
  const headH = Math.max(titleLines.length * 22 + subLines.length * 17 + scopeLines.length * 17, logo ? LOGO_H : 0);

  // Legend rows: swatches with labels, wrapped across the width
  const items = parts.legend?.items ?? [];
  measure.font = `12px ${c.font}`;
  const placed: { x: number; row: number; item: LegendRow }[] = [];
  let x = 0;
  let row = 0;
  for (const item of items) {
    const w = 16 + measure.measureText(item.label).width + 18;
    if (x > 0 && x + w > inner) {
      x = 0;
      row += 1;
    }
    placed.push({ x, row, item });
    x += w;
  }
  const noteLines = parts.legend?.note ? wrap(measure, parts.legend.note, inner) : [];
  const legendH = items.length || noteLines.length
    ? (parts.legend?.title ? 20 : 0) + (items.length ? (row + 1) * 20 : 0) + noteLines.length * 16 + 4
    : 0;

  const picturesH = parts.images.reduce((a, p) => a + p.height, 0) + GAP * Math.max(0, parts.images.length - 1);
  const height = PAD + headH + 14 + picturesH + (legendH ? 14 + legendH : 0) + 18 + 16 + PAD - 6;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * SCALE);
  canvas.height = Math.round(height * SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'top';

  if (logo) ctx.drawImage(logo, width - PAD - logoW, PAD, logoW, LOGO_H);
  let y = PAD;
  ctx.fillStyle = c.ink;
  ctx.font = `600 17px ${c.font}`;
  for (const l of titleLines) {
    ctx.fillText(l, PAD, y);
    y += 22;
  }
  ctx.fillStyle = c.muted;
  ctx.font = `12.5px ${c.font}`;
  for (const l of subLines) {
    ctx.fillText(l, PAD, y);
    y += 17;
  }
  ctx.fillStyle = c.ink2;
  ctx.font = `500 12px ${c.font}`;
  for (const l of scopeLines) {
    ctx.fillText(l, PAD, y);
    y += 17;
  }
  y = PAD + headH + 14;

  for (const p of parts.images) {
    ctx.drawImage(p.image, PAD + (inner - p.width) / 2, y, p.width, p.height);
    y += p.height + GAP;
  }
  y -= GAP;

  if (legendH) {
    y += 14;
    if (parts.legend?.title) {
      ctx.fillStyle = c.ink;
      ctx.font = `600 12px ${c.font}`;
      ctx.fillText(parts.legend.title, PAD, y);
      y += 20;
    }
    ctx.font = `12px ${c.font}`;
    for (const p of placed) {
      const px = PAD + p.x;
      const py = y + p.row * 20;
      ctx.fillStyle = p.item.color;
      if (p.item.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(px + 6, py + 7, 6, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(px, py + 1, 12, 12);
      ctx.fillStyle = c.ink;
      ctx.fillText(p.item.label, px + 16, py + 1);
    }
    if (items.length) y += (row + 1) * 20;
    ctx.fillStyle = c.muted;
    for (const l of noteLines) {
      ctx.fillText(l, PAD, y);
      y += 16;
    }
  }

  // Footer, under a hairline
  ctx.fillStyle = c.line;
  ctx.fillRect(PAD, height - PAD - 22, inner, 1);
  ctx.fillStyle = c.muted;
  ctx.font = `11px ${c.font}`;
  ctx.fillText(footerText(), PAD, height - PAD - 12);
  return canvas;
}

/** A file name from a title: "Classrooms short by district" -> "classrooms-short-by-district-2026-12-09.png". */
export function fileName(title: string, date = new Date()): string {
  const slug = title.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 60)
    || 'export';
  return `${slug}-${date.toISOString().slice(0, 10)}.png`;
}

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'));

export async function downloadCanvas(canvas: HTMLCanvasElement, title: string): Promise<void> {
  const url = URL.createObjectURL(await toBlob(canvas));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Whether this browser can put an image on the clipboard. */
export const canCopyImage = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

export async function copyCanvas(canvas: HTMLCanvasElement): Promise<void> {
  // The promise form keeps Safari's user-gesture check happy
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(canvas) })]);
}

/** Opens the picture alone in a new window and prints it. */
export function printCanvas(canvas: HTMLCanvasElement, title: string): void {
  const w = window.open('', '_blank');
  if (!w) throw new Error('The print window was blocked. Allow pop-ups for this site and try again.');
  const doc = w.document;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent = '@page{margin:12mm}html,body{margin:0}img{display:block;max-width:100%;max-height:100vh;margin:0 auto}';
  doc.head.appendChild(style);
  const img = doc.createElement('img');
  img.alt = title;
  img.onload = () => {
    w.focus();
    w.print();
  };
  img.src = canvas.toDataURL('image/png');
  doc.body.appendChild(img);
}
