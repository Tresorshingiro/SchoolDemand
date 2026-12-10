import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadDataset, type Dataset } from './data';
import { ThemeToggle, useTheme } from './theme';
import { useAuth } from './auth';
import UserMenu from './UserMenu';
import { LogoMark } from './site/SiteChrome';
import ProjectionPage from './components/ProjectionPage';
import HelpDialog from './HelpDialog';

/**
 * The dashboard (signed-in users): the actual school years and the four projected years after the newest, picked
 * with the Year control.
 */
export default function App() {
  const { mode } = useTheme();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    loadDataset().then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Signing out ends the session here and on the portal; the browser then leaves for the portal's sign-out
  const onSignOut = () => {
    navigate('/', { replace: true });
    void signOut();
  };

  if (error) {
    return <div className="p-8 text-sm text-ink2">Could not load the dashboard data: {error}</div>;
  }
  if (!data) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading data…</div>;
  }

  const { meta } = data;
  const projected = meta.projectionYears;
  // Every source and its year, in the tooltip of the line under the title (and in Help)
  const sources = [
    `school data ${meta.baseYear} (MINEDUC)`,
    meta.ratesYear ? `repetition and dropout rates ${meta.ratesYear}` : '',
    meta.teachers.year ? `teachers ${meta.teachers.year}` : '',
    'catchment population (NISR)',
  ].filter(Boolean).join(' · ');

  return (
    <div className="print-frame min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/" title="School Demand & Demographics — home" className="shrink-0 print:hidden">
            <LogoMark size={32} />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold text-ink sm:text-lg">School Demand &amp; Demographics</h1>
            <p className="cursor-help text-xs text-muted" title={`Data: ${sources}. More in Help.`}>
              MINEDUC school data {meta.baseYear}
              {projected.length ? ` · projected ${projected[0]}–${projected[projected.length - 1]}` : ''}
            </p>
          </div>
          <button type="button" onClick={() => setHelp(true)} title="Terms, method and data"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-ink2 hover:text-ink print:hidden">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
            </svg>
            Help
          </button>
          <ThemeToggle className="grid h-8 w-8 place-items-center rounded-md border border-line text-ink2 hover:text-ink print:hidden" />
          <UserMenu onSignOut={onSignOut} />
        </div>
      </header>

      <ProjectionPage current={data} mode={mode} />
      <HelpDialog open={help} onClose={() => setHelp(false)} meta={meta} />
    </div>
  );
}
