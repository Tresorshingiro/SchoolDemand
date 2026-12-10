import { useEffect, useRef } from 'react';
import type { Meta } from './data';

/** The terms a first-time reader meets on the dashboard, in plain words. */
const GLOSSARY: [string, string][] = [
  ['Class stream', 'One class of a grade taught together, e.g. P1A. A school with P1A, P1B and P1C has three P1 streams.'],
  ['Rooms available', 'The physical classrooms recorded in the school data. Projected years keep these rooms: no new construction is assumed.'],
  ['Rooms required', 'Students ÷ students per classroom (46 by default), rounded up. In full-day levels every class stream needs a room of its own.'],
  ['Gap / classrooms short', 'Gap = rooms available − rooms required (+ spare rooms, − missing rooms). Classrooms short adds up the missing rooms of the schools that lack rooms; spare rooms of one school do not fill another.'],
  ['Double shift', 'Two class streams using the same room, one in the morning and one in the afternoon (Pre-Primary and Primary).'],
  ['Full-day levels', 'Lower and Upper Secondary, TVET and Professional Education study all day: no double shift. A stream sharing a room there is counted as a stream without a room.'],
  ['Grades', 'N1–N3 Pre-Primary · P1–P6 Primary · S1–S3 Lower Secondary · S4–S6 Upper Secondary · L3–L5 TVET (L1–L2 short courses are not projected) · Y1–Y3 Professional Education (teacher training colleges).'],
  ['Combination', 'The subject combination or trade of an Upper Secondary, TVET or Professional Education class (MEG, SOD, ACC …). Combinations never share a room.'],
  ['N1 plan (intake)', 'How many new N1 pupils start school each year in each district. The default, Catchment, is the number of children aged 3 living in each pre-primary school’s catchment area (NISR population shared to schools by GIS). Admins can save other plans.'],
  ['Catchment area', 'The area a pre-primary school serves, drawn by GIS around the school.'],
  ['Repetition / dropout', 'The share of students who repeat their grade or leave school each year (MINEDUC rates per district). Both can be switched off to see their effect.'],
  ['Students per classroom', 'The capacity used for rooms required: 46 for every level by default; try another number with the control at the top.'],
  ['Pupils per teacher', 'Students ÷ teachers, for the public and government-aided schools in the MINEDUC teachers file only. Private schools are not in that file and are left out, never counted as 0 teachers.'],
  ['New schools', 'A what-if: a school placed on the map takes the pupils that crowded schools within walking distance (on the road network) have no room for, from its opening year.'],
];

/** How the projection is made, in five steps. */
const METHOD = [
  'Start from the actual school year: students, class streams and rooms of every school.',
  'Each year every grade keeps its repeaters, loses its dropouts and promotes the rest one grade up.',
  'New students enter the first grade of each level: N1 from the N1 plan; P1 from the school’s own N3; S1 from the district’s P6; S4 / L3 / Y1 from the district’s S3, split as in the actual year.',
  'Class streams keep the size they had in the actual year; rooms stay as they are.',
  'Rooms required, double shift and the gap are counted again for every school and year.',
];

/** Help / About: what the dashboard shows, its terms, its method and its data. */
export default function HelpDialog({ open, onClose, meta }: { open: boolean; onClose: () => void; meta: Meta }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const projected = meta.projectionYears;
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="help-title"
      onClick={(e) => e.target === ref.current && onClose()} // a click on the backdrop closes it
      className="w-[min(760px,calc(100vw-2rem))] max-h-[85vh] overflow-y-auto rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50">
      <div className="sticky top-0 flex items-center gap-3 border-b border-line bg-surface px-5 py-3">
        <h2 id="help-title" className="flex-1 text-base font-semibold">About School Demand &amp; Demographics</h2>
        <button type="button" onClick={onClose} aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-md border border-line text-ink2 hover:text-ink">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="space-y-5 px-5 py-4 text-sm leading-relaxed text-ink2">
        <p>
          Do Rwanda’s schools have enough classrooms, now and as cohorts move up and new children start school? The
          dashboard compares the rooms each school has with the rooms its students need, for {meta.baseYear} (actual) and
          {' '}{projected[0]}–{projected[projected.length - 1]} (projected), at every level.
        </p>
        <section>
          <h3 className="mb-2 font-semibold text-ink">Terms</h3>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[170px_1fr]">
            {GLOSSARY.map(([term, text]) => (
              <div key={term} className="contents">
                <dt className="font-medium text-ink">{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-ink">How the projection is made</h3>
          <ol className="list-decimal space-y-1 pl-5">
            {METHOD.map((m) => <li key={m}>{m}</li>)}
          </ol>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-ink">Data</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>School data (students, class streams, classrooms): MINEDUC, school year {meta.actualYears.join(', ')}.</li>
            {meta.ratesYear && <li>Repetition and dropout rates per district: MINEDUC, {meta.ratesYear}.</li>}
            {meta.teachers.year && <li>Teachers per school and level: MINEDUC teachers file, {meta.teachers.year}.</li>}
            <li>Children aged 3 per pre-primary catchment area: NISR population projections shared to schools by GIS.</li>
            <li>District and sector boundaries: RSA GeoHub (gh.space.gov.rw), “Administrative boundaries corrected”.</li>
          </ul>
        </section>
      </div>
    </dialog>
  );
}
