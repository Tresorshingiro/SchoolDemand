import { createContext } from 'react';
import type { ECharts } from 'echarts/core';
import { composeImage, loadImage, type Legend } from '../exportImage';

/** A chart drawn in a card, with the legend its picture needs when its own legend is HTML outside the chart. */
export interface Registered {
  chart: ECharts;
  legend?: Legend;
}

/** A Card hands this to the charts inside it, which register themselves (null on leaving) so it can export them. */
export const ChartExportContext = createContext<((key: object, entry: Registered | null) => void) | null>(null);

/** What the page shows (level, area, year), written under the title of every exported picture. */
export const ExportScopeContext = createContext<string | undefined>(undefined);

/** One chart as drawn now (SVG renderer), as an image. */
async function chartImage(chart: ECharts) {
  // The SVG the chart has drawn on the page
  const el = chart.getDom().querySelector('svg');
  if (!el) throw new Error('The chart is not drawn yet');
  const clone = el.cloneNode(true) as SVGSVGElement;
  clone.removeAttribute('style');
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const svg = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    return { image: await loadImage(url), width: chart.getWidth(), height: chart.getHeight() };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The card's charts, in page order, with the card's title, subtitle and the page's scope, as one picture. */
export async function chartsCanvas(entries: Registered[], title: string, subtitle?: string, scope?: string) {
  const ordered = [...entries].sort((a, b) =>
    a.chart.getDom().compareDocumentPosition(b.chart.getDom()) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  const images = await Promise.all(ordered.map((e) => chartImage(e.chart)));
  return composeImage({ title, subtitle, scope, images, legend: ordered.find((e) => e.legend)?.legend });
}
