import { useContext, useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import type { Legend } from '../exportImage';
import { ChartExportContext } from './chartExport';

echarts.use([BarChart, LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, SVGRenderer]);

interface Props {
  option: EChartsCoreOption;
  height: number;
  onClick?: (name: string) => void;
  label: string;
  /** The legend an exported picture needs, when the chart's legend is HTML beside it (the grade colours). */
  exportLegend?: Legend;
}

/**
 * Thin ECharts wrapper: SVG renderer, resizes with its container, reports bar clicks by category name. The card around
 * it (if any) gets the chart, to offer it as an image.
 */
export default function EChart({ option, height, onClick, label, exportLegend }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;
  const register = useContext(ChartExportContext);
  const key = useRef({}).current;

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: 'svg' });
    chartRef.current = chart;
    chart.on('click', (p) => clickRef.current?.(String(p.name)));
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!register || !chart) return;
    register(key, { chart, legend: exportLegend });
    return () => register(key, null);
  }, [register, key, exportLegend]);

  return <div ref={ref} style={{ height }} role="img" aria-label={label} />;
}
