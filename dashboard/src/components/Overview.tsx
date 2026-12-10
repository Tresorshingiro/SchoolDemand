import { useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { stripClicks } from '../exportImage';
import { ChartExportContext, ExportScopeContext, chartsCanvas, type Registered } from './chartExport';
import ExportMenu from './ExportMenu';
import {
  ALL_LEVELS, applyFilters, bySchool, fmt, fmtGap, gradeTotals, gradesByArea, levelOf, pct, provinceOf, totals, totalsBy,
  type Dataset, type Filters, type Level, type Totals,
} from '../data';
import type { Mode } from '../theme';
import { printReport, usePrinting } from '../print';
import SchoolMap, { type MapPlanning } from './SchoolMap';
import SchoolTable from './SchoolTable';
import SchoolPanel from './SchoolPanel';
import SchoolSearch from './SchoolSearch';
import {
  CompareBars, CompareTable, CrowdingByArea, DoubleShiftByArea, GapHistogram, GradeChart, GradeLegend, ShortageByArea,
  StackedGradesByArea, StatusSplit, dsName,
} from './Charts';

export const PRE_PRIMARY = 0; // the level shown first (index into meta.levels)
const TOP_SCHOOLS = 50; // schools in the largest-schools chart ("Show all")
export const TOP = 10; // rows a ranking chart shows until "Show all"

/** "Show all 30" / "Top 10" switch of a ranking chart (nothing when every row already shows). */
export function ShowAll({ total, open, onToggle, limit = TOP }: { total: number; open: boolean; onToggle: () => void; limit?: number }) {
  if (total <= limit) return null;
  return (
    <button type="button" onClick={onToggle} aria-expanded={open}
      className="shrink-0 rounded-md border border-line px-2.5 py-1 text-xs text-ink2 hover:text-ink print:hidden">
      {open ? `Top ${limit}` : `Show all ${total}`}
    </button>
  );
}

/** One line naming the areas a ranking leaves out because their value is zero. */
function ZeroNote({ names, text }: { names: string[]; text: string }) {
  if (!names.length) return null;
  return (
    <p className="px-4 pb-3 text-xs text-muted">
      <span className="text-ink2">{text} ({names.length}):</span> {names.join(', ')}
    </p>
  );
}

export function Card({ title, sub, children, className = '', aside }: {
  title: string; sub?: string; children: ReactNode; className?: string; aside?: ReactNode;
}) {
  // The charts inside register themselves, so the card can offer them as one picture with its title
  const [charts, setCharts] = useState<ReadonlyMap<object, Registered>>(new Map());
  const register = useCallback((key: object, entry: Registered | null) => setCharts((m) => {
    if (m.get(key) === entry || (!entry && !m.has(key))) return m;
    const next = new Map(m);
    if (entry) next.set(key, entry);
    else next.delete(key);
    return next;
  }), []);
  const scope = useContext(ExportScopeContext);
  return (
    <section className={`card ${className}`}>
      <header className="flex flex-wrap items-start gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
        </div>
        {aside}
        {charts.size > 0 && (
          <ExportMenu title={title} make={() => chartsCanvas([...charts.values()], title, stripClicks(sub), scope)} />
        )}
      </header>
      <ChartExportContext.Provider value={register}>{children}</ChartExportContext.Provider>
    </section>
  );
}

/** Heading that opens a part of the page (what schools have, classrooms shortage). */
export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="print-keep-next flex flex-wrap items-baseline gap-x-3 gap-y-0.5 pt-4">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ stat tiles */

const ICONS = {
  school: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-5h6v5M12 5V2l3 1.5L12 5',
  students: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  groups: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  door: 'M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M14 12h.01',
  required: 'M9 4h6v3H9zM9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3M9 12h6M9 16h4',
  shift: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
  alert: 'M12 3 2 20h20L12 3M12 10v4M12 17h.01',
} as const;

function Icon({ name, className = '' }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function Stat({ icon, label, value, note, alert = false, className = '' }: {
  icon: keyof typeof ICONS; label: string; value: string; note?: string; alert?: boolean; className?: string;
}) {
  return (
    <div className={`card relative overflow-hidden px-3.5 py-2 ${className}`}>
      {alert && <div className="absolute inset-x-0 top-0 h-[3px] bg-[var(--deficit)]" aria-hidden="true" />}
      <div className="flex items-center gap-2 text-xs text-ink2">
        <span className={`grid h-6 w-6 place-items-center rounded-md ${
          alert ? 'bg-[var(--deficit-soft)] text-[var(--deficit)]' : 'bg-[var(--accent-soft)] text-accent'}`}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
        {label}
      </div>
      <div className="mt-1 text-xl font-semibold leading-tight text-ink">{value}</div>
      {note && <div className="text-[11px] leading-snug text-muted">{note}</div>}
    </div>
  );
}

/** How a level counts rooms: full day, double shift, or null for all levels together (both). */
const roomRule = (level: Level) => (level.all ? null : level.fullDay);

function Tiles({ t, notes, level }: { t: Totals; notes: { available: string }; level: Level }) {
  const avg = (a: number, b: number) => (b ? fmt(Math.round(a / b)) : '—');
  const required = level.all
    ? `per level: students ÷ ${level.capacity}, a room per stream in full-day levels`
    : level.fullDay ? `a room per stream, ${level.capacity} per room` : `students ÷ ${level.capacity}, rounded up`;
  return (
    <div className="print-cols-tiles grid gap-4 xl:grid-cols-[4fr_3fr]">
      <section aria-label="What schools have">
        <div className="print-tiles-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon="school" label="Schools" value={fmt(t.schools)} note={level.all ? 'every level' : `offering ${level.label.toLowerCase()}`} />
          <Stat icon="students" label="Students" value={fmt(t.students)} note={`${avg(t.students, t.schools)} per school on average`} />
          <Stat icon="groups" label="Class streams" value={fmt(t.classGroups)}
            note={`${avg(t.students, t.classGroups)} students per stream`} />
          <Stat icon="door" label="Rooms available" value={fmt(t.available)} note={notes.available} />
        </div>
      </section>
      <section aria-label="What is needed">
        <div className="print-tiles-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat icon="required" label="Rooms required" value={fmt(t.required)} note={required} />
          <Stat icon="shift" label={dsName(roomRule(level))} value={fmt(t.doubleShift)}
            note={`${pct(t.doubleShift, t.classGroups)} of class streams${level.fullDay ? ' · full day' : ''}`} />
          <Stat icon="alert" label="Classrooms short" value={fmt(t.short)} alert className="col-span-2 sm:col-span-1"
            note={`in ${fmt(t.deficitSchools)} schools · net ${fmtGap(t.netGap)}`} />
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

interface Props {
  data: Dataset;
  mode: Mode;
  /** Show the school-level switch (otherwise fixed to primary). */
  showLevels?: boolean;
  /** Extra controls at the start of the filter bar. */
  controls?: ReactNode;
  /** Prefix for the scope line on the right of the filter bar. */
  scopePrefix?: string;
  /** Extra cards below the stat tiles, given the school codes in scope, the current filters and a function that opens
   * a school's details (school code). */
  top?: (codes: Set<number>, filters: Filters, pickSchool: (code: string) => void) => ReactNode;
  /** Extra cards opening the shortage part of the page. */
  shortageTop?: (codes: Set<number>, filters: Filters) => ReactNode;
  /** Extra cards after the shortage charts, before the school table (same arguments as `top`). */
  afterCharts?: (codes: Set<number>, filters: Filters, pickSchool: (code: string) => void) => ReactNode;
  notes: { available: string; gradeChart: string };
  /** Line shown under the school name in the detail panel. */
  panelContext?: string;
  /** Extra line of what the figures assume, in the printed report's heading. */
  reportNote?: string;
  footer?: (capacity: number) => ReactNode;
  /** Planning new schools on the map (projection page), given the current filters. */
  planning?: (filters: Filters) => MapPlanning | undefined;
}

/** Filter bar, stat tiles, the shortage map, resource charts, then shortage charts and school table over one Dataset. */
export default function Overview({
  data, mode, showLevels = false, controls, scopePrefix, top, shortageTop, afterCharts, notes, panelContext, reportNote, footer,
  planning,
}: Props) {
  const [filters, setFilters] = useState<Filters>({ level: PRE_PRIMARY, district: '', sector: '', school: null });
  const [selected, setSelected] = useState<number | null>(null);
  const printing = usePrinting();
  // Ranking charts opened with "Show all" (the printed report shows every row)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const isOpen = (k: string) => printing || opened.has(k);
  const toggle = (k: string) => setOpened((s) => {
    const next = new Set(s);
    if (!next.delete(k)) next.add(k);
    return next;
  });
  const limitOf = (k: string, limit = TOP) => (isOpen(k) ? undefined : limit);

  // "All levels": one row per school, its levels added together
  const allRows = useMemo(() => bySchool(data.schools), [data]);
  const levelRows = useMemo(
    () => (filters.level === ALL_LEVELS ? allRows : data.schools.filter((r) => r.l === filters.level)),
    [data, allRows, filters.level],
  );
  const districts = useMemo(() => [...new Set(levelRows.map((r) => r.d))].sort(), [levelRows]);
  const sectors = useMemo(
    () => (filters.district ? [...new Set(levelRows.filter((r) => r.d === filters.district).map((r) => r.s))].sort() : []),
    [levelRows, filters.district],
  );
  const rows = useMemo(() => applyFilters(levelRows, filters), [levelRows, filters]);
  const codes = useMemo(() => new Set(rows.map((r) => r.c)), [rows]);
  const t = useMemo(() => totals(rows), [rows]);

  // Area charts: districts for the whole level, or the sectors of the chosen district (only the picked school's own
  // figures when the search box picked one).
  const areaRows = useMemo(
    () => (filters.district
      ? levelRows.filter((r) => r.d === filters.district && (filters.school === null || r.c === filters.school))
      : levelRows),
    [levelRows, filters.district, filters.school],
  );
  const areaLabel = filters.district ? 'sector' : 'district';
  const areaKey = useCallback((r: { d: string; s: string }) => (filters.district ? r.s : r.d), [filters.district]);
  const byArea = useMemo(() => [...totalsBy(areaRows, areaKey)], [areaRows, areaKey]);
  const areaGrades = useMemo(
    () => gradesByArea(data.grades, data.meta, filters.level, areaRows, areaKey),
    [data, filters.level, areaRows, areaKey],
  );
  // The largest schools in scope, by students per grade (school code as key; names can repeat)
  const topSchools = useMemo(() => {
    const total = (a: { students: number[] }) => a.students.reduce((x, v) => x + v, 0);
    return gradesByArea(data.grades, data.meta, filters.level, rows, (r) => String(r.c))
      .sort((a, b) => total(b) - total(a))
      .slice(0, TOP_SCHOOLS);
  }, [data, filters.level, rows]);
  const schoolLabel = useMemo(() => {
    const byCode = new Map(rows.map((r) => [String(r.c), r]));
    return (code: string) => {
      const r = byCode.get(code);
      return r ? { name: r.n, sub: `${r.d} · ${r.s} · gap ${fmtGap(r.gap)}` } : { name: code };
    };
  }, [rows]);
  const pickSchool = useCallback((code: string) => setSelected(Number(code)), []);
  // Available vs required: provinces for the whole country, sectors inside a district.
  const compare = useMemo(() => {
    const groups = filters.district ? byArea : [...totalsBy(levelRows, (r) => provinceOf(r.d))];
    return groups
      .map(([name, x]) => ({ name, ...x }))
      .sort((a, b) => (filters.district ? b.short - a.short : a.name.localeCompare(b.name)));
  }, [filters.district, byArea, levelRows]);
  const grades = useMemo(
    () => gradeTotals(data.grades, data.meta, filters.level, codes),
    [data, filters.level, codes],
  );

  const pickArea = useCallback(
    (name: string) =>
      setFilters((f) => (f.district
        ? { ...f, sector: f.sector === name ? '' : name, school: null }
        : { ...f, district: name, sector: '', school: null })),
    [],
  );
  const closePanel = useCallback(() => setSelected(null), []);
  // A school found with the search box filters the whole page to it (in a level it offers; its district and sector
  // become the area filters) and opens its details.
  const findSchool = useCallback((code: number, levels: number[]) => {
    const row = data.schools.find((r) => r.c === code);
    if (!row) return;
    setFilters((f) => ({
      level: f.level === ALL_LEVELS || levels.includes(f.level) ? f.level : levels[0], district: row.d, sector: row.s,
      school: code,
    }));
    setSelected(code);
  }, [data]);
  const clearArea = () => setFilters((f) => ({ ...f, district: '', sector: '', school: null }));
  // Another level keeps the picked school when it offers that level (All levels always keeps it)
  const pickLevel = (i: number) => {
    const keep = filters.school !== null
      && (i === ALL_LEVELS || data.schools.some((r) => r.c === filters.school && r.l === i));
    setFilters(keep ? { ...filters, level: i } : { level: i, district: '', sector: '', school: null });
    if (!keep) setSelected(null);
  };
  const pickedSchool = filters.school === null ? undefined : data.schools.find((r) => r.c === filters.school);
  const gaps = useMemo(() => rows.map((r) => r.gap), [rows]);
  // Rankings leave out the areas at zero and name them in one line instead
  const shortAreas = useMemo(() => byArea.filter(([, x]) => x.short > 0), [byArea]);
  const noShort = useMemo(() => byArea.filter(([, x]) => x.short === 0).map(([n]) => n).sort(), [byArea]);
  const dsAreas = useMemo(() => byArea.filter(([, x]) => x.doubleShift > 0), [byArea]);
  const noDs = useMemo(() => byArea.filter(([, x]) => x.doubleShift === 0).map(([n]) => n).sort(), [byArea]);
  const pickedArea = filters.district ? filters.sector || undefined : undefined; // the sector picked: outlined

  const { meta } = data;
  const level = levelOf(meta, filters.level);
  const rule = roomRule(level);
  const tabs = [{ key: 'ALL', label: 'All', i: ALL_LEVELS }, ...meta.levels.map((l, i) => ({ key: l.key, label: l.label, i }))];
  const scope = [pickedSchool?.n, filters.sector && `${filters.sector} sector`, filters.district && `${filters.district} district`]
    .filter(Boolean).join(', ') || 'All districts';
  const reportScope = scopePrefix ?? `${meta.built.slice(0, 4)} actual`;
  // Under the title of an exported chart or map: what it shows
  const exportScope = `${level.label} · ${scope} · ${reportScope} · ${level.capacity} students per room`;
  const reportFile = ['Classroom_Sufficiency', level.label, pickedSchool?.n || filters.sector || filters.district || 'Rwanda', reportScope]
    .join(' - ').replace(/[·:]/g, '').replace(/\s+/g, ' ').trim();
  const pickHint = filters.district ? 'Click a bar to filter to that sector.' : 'Click a bar to filter to that district.';

  return (
    <>
      {/* One filter row above everything it scopes */}
      <div className="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-4 py-2 sm:px-6"
          title={`${scopePrefix ? `${scopePrefix} · ` : ''}${level.label} (${level.grades.join(', ')}) · ${scope}`}>
          {showLevels && (
            <>
              <div className="hidden gap-0.5 rounded-lg bg-[var(--line)] p-0.5 lg:flex" role="radiogroup" aria-label="School level">
                {tabs.map((l) => (
                  <button key={l.key} type="button" role="radio" aria-checked={filters.level === l.i}
                    onClick={() => pickLevel(l.i)} title={l.i === ALL_LEVELS ? 'Every school, all its levels together' : undefined}
                    className={`rounded-md px-3 py-1 text-sm ${filters.level === l.i
                      ? 'bg-surface font-medium text-ink shadow-sm' : 'text-ink2 hover:text-ink'}`}>
                    {l.label}
                  </button>
                ))}
              </div>
              <select aria-label="School level" value={filters.level} className="h-8 px-2 text-sm lg:hidden"
                onChange={(e) => pickLevel(Number(e.target.value))}>
                {tabs.map((l) => <option key={l.key} value={l.i}>{l.i === ALL_LEVELS ? 'All levels' : l.label}</option>)}
              </select>
            </>
          )}
          <select aria-label="District" value={filters.district} className="h-8 px-2 text-sm"
            onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value, sector: '', school: null }))}>
            <option value="">All districts</option>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
          {filters.district && (
            <select aria-label="Sector" value={filters.sector} className="h-8 px-2 text-sm"
              onChange={(e) => setFilters((f) => ({ ...f, sector: e.target.value, school: null }))}>
              <option value="">All sectors</option>
              {sectors.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
          {pickedSchool && (
            <span className="inline-flex h-8 max-w-[260px] items-center gap-1 rounded-md border border-accent bg-[var(--accent-soft)] pl-2.5 pr-1 text-sm text-ink"
              title={`${pickedSchool.n} · code ${pickedSchool.c}`}>
              <span className="truncate">{pickedSchool.n}</span>
              <button type="button" aria-label={`Remove the school filter (${pickedSchool.n})`}
                className="grid h-6 w-6 shrink-0 place-items-center rounded text-ink2 hover:text-ink"
                onClick={() => setFilters((f) => ({ ...f, school: null }))}>
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </span>
          )}
          {(filters.district || filters.sector || filters.school !== null) && (
            <button type="button" className="px-1 text-sm text-accent hover:underline" onClick={clearArea}>
              Clear
            </button>
          )}
          <SchoolSearch schools={data.schools} meta={meta} onPick={findSchool} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {controls}
            <button type="button" onClick={() => void printReport(reportFile)}
              title="Opens the print dialog: choose Save as PDF to download the report"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm text-ink2 hover:text-ink">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.75"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              </svg>
              Generate report
            </button>
          </div>
        </div>
      </div>

      <ExportScopeContext.Provider value={exportScope}>
      <main className="mx-auto max-w-[1400px] space-y-4 px-4 py-4 sm:px-6">
        {/* Report heading, shown only on paper */}
        <div className="hidden border-b border-line pb-3 print:block">
          <h2 className="text-lg font-semibold text-ink">{level.label} ({level.grades.join(', ')}) · {scope}</h2>
          <p className="text-xs text-ink2">
            {reportScope} · Capacity {level.capacity} students per room{reportNote ? ` · ${reportNote}` : ''} · Source: {meta.source} · Printed {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <Tiles t={t} notes={notes} level={level} />

        {/* The map and the gap split come first, right under the tiles */}
        <div className="print-cols-3 grid gap-4 lg:grid-cols-3">
          <Card title="Schools on the map" sub="Colour shows the classroom gap. Use the legend on the map to filter; click a cluster to zoom in, a school for its details." className="print-span-2 print-map flex min-h-[600px] flex-col lg:col-span-2">
            <div className="flex-1">
              <SchoolMap rows={rows} mode={mode} selected={selected} onSelect={setSelected}
                district={filters.district} sector={filters.sector} planning={planning?.(filters)} />
            </div>
          </Card>
          <div className="flex flex-col gap-4">
            <Card title="Schools by classroom gap" sub={`${fmt(t.schools)} schools in scope · same colours as the map`}>
              <div className="px-4 pb-2"><StatusSplit t={t} mode={mode} /></div>
              <div className="px-2 pb-2"><GapHistogram gaps={gaps} mode={mode} /></div>
            </Card>
            <Card title={`Classrooms short by ${areaLabel}`} className="flex-1"
              sub={`${isOpen('short') || shortAreas.length <= TOP ? 'Largest first' : `The ${TOP} largest`}. ${pickHint}`}
              aside={<ShowAll total={shortAreas.length} open={isOpen('short')} onToggle={() => toggle('short')} />}>
              {shortAreas.length ? (
                <div className="px-2 pb-2">
                  <ShortageByArea data={shortAreas} mode={mode} areaLabel={areaLabel} onPick={pickArea}
                    limit={limitOf('short')} highlight={pickedArea} />
                </div>
              ) : (
                <p className="px-4 pb-3 text-sm text-muted">No classrooms short in any {areaLabel}.</p>
              )}
              {shortAreas.length > 0 && <ZeroNote names={noShort} text={`No shortage`} />}
            </Card>
          </div>
        </div>

        {top?.(codes, filters, pickSchool)}

        {/* ---------------------------------------------------------------- what schools have */}
        <SectionTitle title="Students and rooms"
          sub={`${level.label} by ${areaLabel}${filters.district ? ` · ${filters.district} district` : ''}`} />
        <div className="print-cols-2 grid gap-4 lg:grid-cols-2">
          <Card title={`Students by ${areaLabel} and grade`}
            sub={`${isOpen('students') || areaGrades.length <= TOP ? 'Largest first' : `The ${TOP} largest`}. ${pickHint}`}
            aside={<>
              <GradeLegend grades={level.grades} mode={mode} />
              <ShowAll total={areaGrades.length} open={isOpen('students')} onToggle={() => toggle('students')} />
            </>}>
            <div className="px-2 pb-2">
              <StackedGradesByArea data={areaGrades} grades={level.grades} measure="students" mode={mode} areaLabel={areaLabel}
                onPick={pickArea} limit={limitOf('students')} highlight={pickedArea} />
            </div>
          </Card>
          <Card title={`Students per room by ${areaLabel}`}
            sub={`Students ÷ rooms available. Red: more than the ${level.capacity} a room seats. ${
              isOpen('crowding') || byArea.length <= TOP ? 'Most crowded first' : `The ${TOP} most crowded`}. ${pickHint}`}
            aside={<ShowAll total={byArea.length} open={isOpen('crowding')} onToggle={() => toggle('crowding')} />}>
            <div className="px-2 pb-2">
              <CrowdingByArea data={byArea} capacity={level.capacity} mode={mode} areaLabel={areaLabel} onPick={pickArea}
                limit={limitOf('crowding')} highlight={pickedArea} />
            </div>
          </Card>
        </div>
        <Card title={`Largest ${isOpen('schools') ? topSchools.length : Math.min(TOP, topSchools.length)} schools by students and grade`}
          sub={`${level.label} · ${scope}. Largest first. Click a bar for the school's details.`}
          aside={<>
            <GradeLegend grades={level.grades} mode={mode} />
            <ShowAll total={topSchools.length} open={isOpen('schools')} onToggle={() => toggle('schools')} />
          </>}>
          <div className="px-2 pb-2">
            <StackedGradesByArea data={topSchools} grades={level.grades} measure="students" mode={mode} areaLabel="school"
              labelOf={schoolLabel} onPick={pickSchool} pickText="Click for the school's details"
              limit={limitOf('schools')} highlight={filters.school === null ? undefined : String(filters.school)} />
          </div>
          {topSchools.length === TOP_SCHOOLS && isOpen('schools') && (
            <p className="px-4 pb-3 text-xs text-muted">The {TOP_SCHOOLS} largest; the school table below lists every school.</p>
          )}
        </Card>

        {/* ---------------------------------------------------------------- classrooms shortage */}
        <SectionTitle title="Classrooms shortage"
          sub={`Rooms available against rooms required at ${level.capacity} students per room`} />

        {shortageTop?.(codes, filters)}

        <div className="print-cols-3 grid gap-4 lg:grid-cols-3">
          <Card title={`Rooms available vs required by ${filters.district ? 'sector' : 'province'}`}
            sub={filters.district
              ? `${isOpen('compare') || compare.length <= TOP ? 'Sectors' : `The ${TOP} sectors`} with the largest shortage first. Click a bar to filter.`
              : `Every district of each province, ${level.label.toLowerCase()}.`}
            aside={filters.district
              ? <ShowAll total={compare.length} open={isOpen('compare')} onToggle={() => toggle('compare')} /> : undefined}>
            {(() => {
              const shown = filters.district && !isOpen('compare') ? compare.slice(0, TOP) : compare;
              return (
                <div className="space-y-2 px-2 pb-3">
                  <CompareBars data={shown} mode={mode} fullDay={rule} horizontal highlight={pickedArea}
                    label={`Rooms available versus required by ${filters.district ? 'sector' : 'province'}`}
                    onPick={filters.district ? pickArea : undefined} />
                  <CompareTable data={shown} highlight={pickedArea} nameLabel={filters.district ? 'Sector' : 'Province'}
                    total={!filters.district || isOpen('compare') || compare.length <= TOP} />
                </div>
              );
            })()}
          </Card>
          <Card title="Rooms available vs required, by grade" sub={notes.gradeChart}>
            <div className="space-y-2 px-2 pb-3">
              <GradeChart data={grades} mode={mode} fullDay={rule} />
              <CompareTable data={grades.map((g) => ({ ...g, name: g.grade }))} nameLabel="Grade" />
            </div>
          </Card>
          <Card title={rule === null ? `Double shift or no room by ${areaLabel}`
            : rule ? `Class streams without a room by ${areaLabel}` : `Double-shift share by ${areaLabel}`}
            sub={`${rule === null
              ? 'Pre-Primary and Primary streams sharing a room (double shift), and streams of the full-day levels without a room of their own.'
              : rule
                ? 'Full-day level: no double shift, so a class stream that shares a room has no room of its own.'
                : 'Class streams that share their room with another stream.'} ${
              isOpen('ds') || dsAreas.length <= TOP ? 'Highest first' : `The ${TOP} highest`}.`}
            aside={<ShowAll total={dsAreas.length} open={isOpen('ds')} onToggle={() => toggle('ds')} />}>
            {dsAreas.length ? (
              <div className="px-2 pb-2">
                <DoubleShiftByArea data={dsAreas} mode={mode} areaLabel={areaLabel} fullDay={rule} onPick={pickArea}
                  limit={limitOf('ds')} highlight={pickedArea} />
              </div>
            ) : (
              <p className="px-4 pb-3 text-sm text-muted">None in any {areaLabel}.</p>
            )}
            {dsAreas.length > 0 && <ZeroNote names={noDs} text="None" />}
          </Card>
        </div>

        {afterCharts?.(codes, filters, pickSchool)}

        <Card title="Schools" sub={`Largest deficits first. Click a row for details; click a column to sort. The filters here only narrow this table.${
          level.all ? " All levels: a school's gap is the sum of its levels' shortages (spare rooms of one level do not cover another), else its spare rooms." : ''}`}>
          <SchoolTable rows={rows} mode={mode} selected={selected} onSelect={setSelected}
            fullDay={rule} />
        </Card>

        {footer ? <footer className="space-y-1 pb-8 pt-2 text-xs text-muted">{footer(level.capacity)}</footer> : <div className="pb-4" />}
      </main>
      </ExportScopeContext.Provider>

      {selected !== null && !printing && (
        <SchoolPanel code={selected} data={data} mode={mode} onClose={closePanel} context={panelContext} />
      )}
    </>
  );
}
