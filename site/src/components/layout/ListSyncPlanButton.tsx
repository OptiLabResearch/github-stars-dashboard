import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { getEffectiveCategory } from '../../lib/repoSelectors';
import { GITHUB_USERNAME, safeHttpsUrl } from '../../lib/utils';
import type { Repository } from '../../types';

interface ListSyncPlanButtonProps {
  repos: Repository[];
  allCategories?: string[];
}

interface ListAssignment {
  repository: string;
  list: string;
}

function downloadPlan(assignments: ListAssignment[]): void {
  const plan = {
    version: 1,
    username: GITHUB_USERNAME,
    generated_at: new Date().toISOString(),
    assignments,
  };
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'github-stars-lists-plan.json';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ListSyncPlanButton({ repos, allCategories }: ListSyncPlanButtonProps) {
  const repoOverrides = useStore((state) => state.repoOverrides);
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);

  const eligibleRepos = useMemo(
    () => repos.filter((repo) => Boolean(getEffectiveCategory(repo, repoOverrides))),
    [repos, repoOverrides]
  );

  const categories = useMemo(() => {
    const merged = new Set<string>(allCategories || []);
    eligibleRepos.forEach((repo) => {
      const cat = getEffectiveCategory(repo, repoOverrides);
      if (cat) merged.add(cat);
    });
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [eligibleRepos, allCategories, repoOverrides]);

  const [selectedRepos, setSelectedRepos] = useState<Set<string>>(() => new Set());
  const [listNames, setListNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusableSelector =
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const first = dialogRef.current?.querySelector<HTMLElement>(focusableSelector);
    first?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) || []
      );
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const assignments = eligibleRepos
    .filter((repo) => selectedRepos.has(repo.full_name))
    .map((repo) => ({ repository: repo.full_name, list: listNames[repo.full_name] || '' }))
    .filter((assignment) => assignment.list.trim());

  const toggleRepo = (name: string) => {
    setSelectedRepos((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelectedRepos(new Set(eligibleRepos.map((repo) => repo.full_name)));
          setListNames(
            Object.fromEntries(
              eligibleRepos.map((repo) => [repo.full_name, getEffectiveCategory(repo, repoOverrides) || ''])
            )
          );
          setIsOpen(true);
        }}
        disabled={eligibleRepos.length === 0}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-3 py-1.5 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5" />
        Review list plan
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 sm:p-6"
          onClick={() => setIsOpen(false)}
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="list-plan-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-[var(--color-gh-border)] p-4 sm:p-5">
              <div>
                <h2 id="list-plan-title" className="text-lg font-semibold text-[var(--color-gh-strong)]">Review GitHub List plan</h2>
                <p className="mt-1 text-sm text-[var(--color-gh-muted)]">
                  Pick the projects and categories you want to save as a GitHub Lists plan. Downloading this file does not change your GitHub account.
                </p>
                <p className="mt-1 text-xs text-[var(--color-gh-muted)]">
                  {eligibleRepos.length} categorized projects from the current view. Filter the dashboard first to narrow the list.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-[var(--color-gh-muted)] hover:bg-[var(--color-gh-hover)] hover:text-[var(--color-gh-strong)]"
                aria-label="Close list plan review"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-gh-border)] px-4 py-3 text-xs">
              <span className="text-[var(--color-gh-muted)]">{assignments.length} assignments selected</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSelectedRepos(new Set(eligibleRepos.map((repo) => repo.full_name)))} className="text-[var(--color-gh-accent)] hover:underline">Select all</button>
                <button type="button" onClick={() => setSelectedRepos(new Set())} className="text-[var(--color-gh-accent)] hover:underline">Clear</button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <ul className="divide-y divide-[var(--color-gh-border)]">
                {eligibleRepos.map((repo) => {
                  const href = safeHttpsUrl(repo.html_url);
                  const fallbackCat = getEffectiveCategory(repo, repoOverrides) || '';
                  return (
                    <li key={repo.full_name} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                      <input
                        type="checkbox"
                        checked={selectedRepos.has(repo.full_name)}
                        onChange={() => toggleRepo(repo.full_name)}
                        aria-label={`Approve ${repo.full_name}`}
                        className="mt-1 accent-[var(--color-gh-accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer" className="break-all text-sm font-medium text-[var(--color-gh-strong)] hover:underline">
                            {repo.full_name}
                          </a>
                        ) : (
                          <span className="break-all text-sm font-medium text-[var(--color-gh-strong)]">{repo.full_name}</span>
                        )}
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--color-gh-muted)]">{repo.llm_summary || repo.description || 'No summary available.'}</p>
                      </div>
                      <select
                        value={listNames[repo.full_name] || fallbackCat}
                        onChange={(event) => setListNames((current) => ({ ...current, [repo.full_name]: event.target.value }))}
                        aria-label={`GitHub List for ${repo.full_name}`}
                        className="max-w-44 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-2 py-1.5 text-xs text-[var(--color-gh-text)]"
                      >
                        {categories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </div>

            <footer className="flex flex-col-reverse justify-between gap-3 border-t border-[var(--color-gh-border)] p-4 sm:flex-row sm:items-center sm:px-5">
              <details className="text-xs text-[var(--color-gh-muted)]">
                <summary className="cursor-pointer hover:text-[var(--color-gh-strong)]">How to apply this plan to GitHub</summary>
                <p className="mt-1">
                  Run <code>python scripts/sync_github_lists.py --plan FILE</code> to preview safely, then add <code>--apply</code> when ready.
                </p>
              </details>
              <button
                type="button"
                disabled={assignments.length === 0}
                onClick={() => downloadPlan(assignments)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--color-gh-accent)] px-4 py-2 text-sm font-medium text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Download approved plan
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
