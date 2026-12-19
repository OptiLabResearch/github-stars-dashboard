import { useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Repository } from '../../types';

interface ListSyncPlanButtonProps {
  repos: Repository[];
}

interface ListAssignment {
  repository: string;
  list: string;
}

function downloadPlan(assignments: ListAssignment[]): void {
  const plan = {
    version: 1,
    username: 'OptiLabResearch',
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

export function ListSyncPlanButton({ repos }: ListSyncPlanButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const eligibleRepos = useMemo(
    () => repos.filter((repo) => repo.llm_category),
    [repos]
  );
  const categories = useMemo(
    () => Array.from(new Set(eligibleRepos.map((repo) => repo.llm_category).filter((value): value is string => Boolean(value)))).sort(),
    [eligibleRepos]
  );
  const [selectedRepos, setSelectedRepos] = useState<Set<string>>(() => new Set());
  const [listNames, setListNames] = useState<Record<string, string>>({});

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
          setListNames(Object.fromEntries(eligibleRepos.map((repo) => [repo.full_name, repo.llm_category || ''])));
          setIsOpen(true);
        }}
        disabled={eligibleRepos.length === 0}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] text-xs text-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)] hover:border-[var(--color-gh-muted)] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Download className="w-3.5 h-3.5" />
        Review list plan
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="list-plan-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-[var(--color-gh-border)] p-4 sm:p-5">
              <div>
                <h2 id="list-plan-title" className="text-lg font-semibold text-[var(--color-gh-strong)]">Review GitHub List plan</h2>
                <p className="mt-1 text-sm text-[var(--color-gh-muted)]">
                  Choose which category suggestions to approve. This only downloads a plan; it does not change GitHub.
                </p>
                <p className="mt-1 text-xs text-[var(--color-gh-muted)]">
                  {eligibleRepos.length} categorized repositories from the current view. Filter the dashboard first to narrow the plan.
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
                {eligibleRepos.map((repo) => (
                  <li key={repo.full_name} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <input
                      type="checkbox"
                      checked={selectedRepos.has(repo.full_name)}
                      onChange={() => toggleRepo(repo.full_name)}
                      aria-label={`Approve ${repo.full_name}`}
                      className="mt-1 accent-[var(--color-gh-accent)]"
                    />
                    <div className="min-w-0 flex-1">
                      <a href={repo.html_url} target="_blank" rel="noreferrer" className="break-all text-sm font-medium text-[var(--color-gh-strong)] hover:underline">
                        {repo.full_name}
                      </a>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--color-gh-muted)]">{repo.llm_summary || repo.description || 'No summary available.'}</p>
                    </div>
                    <select
                      value={listNames[repo.full_name] || repo.llm_category || ''}
                      onChange={(event) => setListNames((current) => ({ ...current, [repo.full_name]: event.target.value }))}
                      aria-label={`GitHub List for ${repo.full_name}`}
                      className="max-w-40 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-2 py-1.5 text-xs text-[var(--color-gh-text)]"
                    >
                      {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </div>

            <footer className="flex flex-col-reverse justify-between gap-3 border-t border-[var(--color-gh-border)] p-4 sm:flex-row sm:items-center sm:px-5">
              <p className="text-xs text-[var(--color-gh-muted)]">
                Then run <code>python scripts/sync_github_lists.py --plan FILE</code> to preview; add <code>--apply</code> to write.
              </p>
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
