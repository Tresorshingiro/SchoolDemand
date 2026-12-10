import { fmt, pct, type SchoolLevel } from '../data';
import {
  PTR_NORMS, fmtRatio, hasTeachers, pupilsPerTeacher, teacherRows, teacherStudents, teacherTotals, teacherTotalsBy,
} from '../teachers';
import type { Mode } from '../theme';
import { PupilsPerTeacherBars, PupilsPerTeacherTrend, type TeacherItem } from './Charts';
import { useState } from 'react';
import { usePrinting } from '../print';
import { Card, SectionTitle, ShowAll, TOP } from './Overview';

const TOP_SCHOOLS = 50; // schools in the highest-pupils-per-teacher chart

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card px-3.5 py-2">
      <div className="text-xs text-ink2">{label}</div>
      <div className="mt-1 text-xl font-semibold leading-tight text-ink">{value}</div>
      <div className="text-[11px] leading-snug text-muted">{note}</div>
    </div>
  );
}

/**
 * Teachers and pupils per teacher for the schools in scope (`codes`) and the level of the filters: the year shown, by
 * area, by year, and the schools with the most pupils per teacher. `byYear` holds every year's school x level rows with
 * their teachers (projected years: the base year's teachers, teachers.ts withTeachers).
 */
export default function TeachersSection({ byYear, year, baseYear, actualYears, level, levelKey, district, codes, mode,
  onPickSchool, onPickYear }: {
  byYear: { year: number; rows: SchoolLevel[] }[];
  year: number;
  baseYear: number;
  actualYears: number[];
  level: number;
  /** Key of the level (NUR, PRI ...) for its pupils-per-teacher norm; undefined for all levels together. */
  levelKey?: string;
  district: string;
  codes: Set<number>;
  mode: Mode;
  onPickSchool: (code: string) => void;
  onPickYear: (year: string) => void;
}) {
  // The two rankings show their top 10 until "Show all" (the printed report shows every row)
  const printing = usePrinting();
  const [allAreas, setAllAreas] = useState(false);
  const [allSchools, setAllSchools] = useState(false);
  const scoped = (rows: SchoolLevel[]) => teacherRows(rows.filter((r) => codes.has(r.c)), level);
  const rows = scoped(byYear.find((y) => y.year === year)?.rows ?? []);
  const t = teacherTotals(rows);

  const areaOf = district ? (r: SchoolLevel) => r.s : (r: SchoolLevel) => r.d;
  // Each area's schools in scope, with or without teacher data: "1 of 1 school" is the whole area, "1 of 4" is not
  const inArea = new Map<string, number>();
  for (const r of rows) inArea.set(areaOf(r), (inArea.get(areaOf(r)) ?? 0) + 1);
  const areas: TeacherItem[] = [...teacherTotalsBy(rows.filter(hasTeachers), areaOf)]
    .map(([name, a]) => ({
      name, ratio: a.ratio ?? 0, teachers: a.teachers, students: a.students, schools: a.schools, of: inArea.get(name),
    }));
  const trend = byYear.map((y) => {
    const a = teacherTotals(scoped(y.rows));
    return { year: y.year, ratio: a.ratio, teachers: a.teachers, students: a.students };
  });
  const names = new Map<string, number>();
  const top = rows.filter(hasTeachers)
    .map((r) => ({ r, ratio: pupilsPerTeacher(r)! }))
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, TOP_SCHOOLS)
    .map(({ r, ratio }) => {
      const name = `${r.n} · ${r.c}`;
      names.set(name, r.c);
      return { name, ratio, teachers: r.t!, students: teacherStudents(r) };
    });

  const projected = year > baseYear;
  const heldNote = projected ? `held at the ${baseYear} count` : `${year} teachers file`;
  const inScope = t.schools + t.noDataSchools;
  // "64 of 122 schools (public and government-aided)": the coverage every teacher figure rests on
  const coverage = `${fmt(t.schools)} of ${fmt(inScope)} schools`;
  const areasOpen = printing || allAreas;
  const schoolsOpen = printing || allSchools;
  const areaNoun = district ? 'sectors' : 'districts';
  const studentShare = pct(t.students, t.students + t.noDataStudents);
  const future = byYear.filter((y) => y.year > baseYear).map((y) => y.year);
  const held = future.length ? `${future[0]}–${future[future.length - 1]} keep the ${baseYear} teachers` : '';
  const norm = levelKey ? PTR_NORMS[levelKey] : undefined;
  return (
    <>
      <SectionTitle title="Teachers"
        sub={`Public and government-aided schools in the MINEDUC teachers file (private schools are not in it)${projected ? `; ${year} students with the ${baseYear} teachers (no recruitment assumed)` : ''}`} />
      {t.schools === 0 ? (
        <Card title={`No teacher data for ${year}`}
          sub="None of the schools in scope has teachers in the MINEDUC teachers file (private schools are not in it).">
          <div className="pb-2" />
        </Card>
      ) : (
        <>
          <div className="print-tiles-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Figure label="Teachers" value={fmt(t.teachers)} note={heldNote} />
            <Figure label="Pupils per teacher" value={fmtRatio(t.ratio)}
              note={`${coverage} · ${fmt(t.students)} students (${studentShare} of students in scope)`} />
            <Figure label="Schools with teacher data" value={`${fmt(t.schools)} of ${fmt(inScope)}`}
              note={t.noDataSchools || t.noDataStudents
                ? `${fmt(t.noDataSchools)} schools, ${fmt(t.noDataStudents)} students without teacher data (mostly private schools): not counted`
                : 'every school in scope'} />
          </div>
          <div className="print-cols-2 grid gap-4 lg:grid-cols-2">
            <Card title={`Pupils per teacher by ${district ? 'sector' : 'district'} — ${coverage}`}
              sub={`${year}${projected ? ` projected, ${baseYear} teachers` : ''} · ${
                areasOpen || areas.length <= TOP ? `${areaNoun}, highest first` : `the ${TOP} highest ${areaNoun}`}. ` +
                `Each bar shows how many of the ${district ? 'sector' : 'district'}'s schools have teacher data.`}
              aside={<ShowAll total={areas.length} open={areasOpen} onToggle={() => setAllAreas((o) => !o)} />}>
              <div className="px-2 pb-3">
                <PupilsPerTeacherBars data={areas} mode={mode} norm={norm} limit={areasOpen ? undefined : TOP}
                  label={`Pupils per teacher by ${district ? 'sector' : 'district'}`} />
              </div>
            </Card>
            <Card title={`Pupils per teacher by year${held ? ` — ${held}` : ''}`}
              sub={`Solid: actual · hatched: projected students over the ${baseYear} teachers (no recruitment assumed) · outlined: the year shown. ${coverage}; click a bar to show that year.`}>
              <div className="px-2 pb-3">
                <PupilsPerTeacherTrend data={trend} mode={mode} year={year} actual={actualYears} onPick={onPickYear} norm={norm} />
              </div>
            </Card>
          </div>
          <Card title={`Highest pupils per teacher — ${schoolsOpen ? top.length : Math.min(TOP, top.length)} schools`}
            sub={`${year} · click a bar for the school's details${schoolsOpen && top.length === TOP_SCHOOLS
              ? `. The ${TOP_SCHOOLS} highest; the school table lists every school` : ''}`}
            aside={<ShowAll total={top.length} open={schoolsOpen} onToggle={() => setAllSchools((o) => !o)} />}>
            <div className="print-expand px-2 pb-3">
              <PupilsPerTeacherBars data={top} mode={mode} label="Schools with the most pupils per teacher" norm={norm}
                limit={schoolsOpen ? undefined : TOP}
                pickText="Click for the school's details"
                onPick={(name) => {
                  const code = names.get(name);
                  if (code !== undefined) onPickSchool(String(code));
                }} />
            </div>
          </Card>
        </>
      )}
    </>
  );
}
