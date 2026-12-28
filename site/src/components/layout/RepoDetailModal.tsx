import { useEffect, useMemo, useRef } from 'react';
import { ExternalLink, GitCompare, X } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { getEffectiveCategory } from '../../lib/repoSelectors';
import { cleanReadmeExcerpt, safeHttpsUrl } from '../../lib/utils';
import type { Repository } from '../../types';

interface RepoDetailModalProps {
  repo: Repository | null;
  isOpen: boolean;
  onClose: () => void;
}

const DEFAULT_CATEGORIES = [
  'AI Assistants',
  'Desktop Apps',
  'Phone Apps',
  'Privacy & Security',
  'System Utilities',
  'Self-Hosted',
  'Web Tools',
  'Data & Research',
  'Media & Games',
  'Guides & Resources',
  'Other',
];

function boolBadge(value: boolean): string {
  return value ? 'Yes' : 'No';
}

export function RepoDetailModal({ repo, isOpen, onClose }: RepoDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { selectedRepos, toggleSelection, repos, repoOverrides, setRepoOverride, clearRepoOverride } = useStore();

  const categoryOptions = useMemo(() => {
    const merged = new Set(DEFAULT_CATEGORIES);
    repos.forEach((item) => {
      if (item.llm_category) merged.add(item.llm_category);
    });
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [repos]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusableSelectors = [
      'button:not([disabled])',
      'a[href]',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');

    const focusFirstElement = () => {
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelectors);
      focusable?.[0]?.focus();
    };

    focusFirstElement();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelectors) || []
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (active === first || active === dialogRef.current) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !repo) return null;

  const isCompared = selectedRepos.includes(repo.full_name);
  const canAddToCompare = isCompared || selectedRepos.length < 6;
  const repoHref = safeHttpsUrl(repo.html_url);
  const releaseHref = safeHttpsUrl(repo.latest_release?.url);
  const effectiveCategory = getEffectiveCategory(repo, repoOverrides) || 'Uncategorized';
  const override = repoOverrides[repo.full_name];
  const cleanedReadme = repo.readme_excerpt ? cleanReadmeExcerpt(repo.readme_excerpt) : '';
  const hasExtendedDetails = Boolean(
    repo.license_spdx || repo.contributor_count !== null && repo.contributor_count !== undefined || repo.latest_release || repo.commit_activity_52w
  );

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 backdrop-blur-sm md:p-8"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Repository details for ${repo.full_name}`}
        tabIndex={-1}
        className="mx-auto max-w-4xl rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-gh-border)] p-5">
          <div className="min-w-0 flex-1">
            <h2 className="break-all text-lg font-semibold text-[var(--color-gh-strong)]">{repo.full_name}</h2>
            <p className="mt-1 text-sm text-[var(--color-gh-muted)]">{repo.description || 'No description'}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSelection(repo.full_name)}
              disabled={!canAddToCompare}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] px-2 py-1 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)] disabled:cursor-not-allowed disabled:opacity-50"
              aria-pressed={isCompared}
            >
              <GitCompare className="h-3 w-3" />
              {isCompared ? 'Remove from compare' : 'Add to compare'}
            </button>
            {repoHref && (
              <a
                href={repoHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--color-gh-border)] px-2 py-1 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
              >
                Open on GitHub
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--color-gh-border)] text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
              aria-label="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5">
          <section>
            <h3 className="mb-2 text-sm font-semibold text-[var(--color-gh-strong)]">Overview</h3>
            <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <div className="rounded bg-[var(--color-gh-bg)] p-3">
                <span className="block text-xs text-[var(--color-gh-muted)]">Category</span>
                {effectiveCategory}
              </div>
              <div className="rounded bg-[var(--color-gh-bg)] p-3">
                <span className="block text-xs text-[var(--color-gh-muted)]">Stars</span>
                {repo.stargazers_count.toLocaleString()}
              </div>
              <div className="rounded bg-[var(--color-gh-bg)] p-3">
                <span className="block text-xs text-[var(--color-gh-muted)]">Forks</span>
                {repo.forks_count.toLocaleString()}
              </div>
              <div className="rounded bg-[var(--color-gh-bg)] p-3">
                <span className="block text-xs text-[var(--color-gh-muted)]">Last Updated</span>
                {repo.days_since_push === null ? 'Unknown' : `${repo.days_since_push}d ago`}
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-[var(--color-gh-strong)]">About this project</h3>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-[var(--color-gh-muted)]">Summary:</span>{' '}
                {repo.llm_summary || repo.description || 'No summary available yet.'}
              </p>
              {repo.llm_watch_note && (
                <p>
                  <span className="text-[var(--color-gh-muted)]">Why watch:</span> {repo.llm_watch_note}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-gh-strong)]">Your organization (saved in this browser)</h3>
                <p className="text-xs text-[var(--color-gh-muted)]">
                  Override the suggested category or jot down a quick personal note. Overrides are used in filtering and GitHub List plans.
                </p>
              </div>
              {override && (
                <button
                  type="button"
                  onClick={() => clearRepoOverride(repo.full_name)}
                  className="text-xs text-[var(--color-gh-danger)] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="block text-xs text-[var(--color-gh-muted)]">
                Custom category
                <select
                  value={override?.category || ''}
                  onChange={(event) => setRepoOverride(repo.full_name, { category: event.target.value })}
                  className="mt-1 w-full rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] px-2.5 py-1.5 text-sm text-[var(--color-gh-text)]"
                >
                  <option value="">Use suggested ({repo.llm_category || 'Uncategorized'})</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-[var(--color-gh-muted)]">
                Personal note
                <textarea
                  rows={2}
                  value={override?.note || ''}
                  onChange={(event) => setRepoOverride(repo.full_name, { note: event.target.value })}
                  placeholder="Why did I save this?"
                  className="mt-1 w-full rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] px-2.5 py-1.5 text-sm text-[var(--color-gh-text)] placeholder:text-[var(--color-gh-muted)]"
                />
              </label>
            </div>
          </section>

          {(hasExtendedDetails || repo.community_health || cleanedReadme) && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-[var(--color-gh-strong)]">More details</h3>
              {hasExtendedDetails && (
                <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                  {repo.license_spdx && (
                    <div className="rounded bg-[var(--color-gh-bg)] p-3">
                      <span className="mb-1 block text-xs text-[var(--color-gh-muted)]">License</span>
                      {repo.license_spdx}
                    </div>
                  )}
                  {repo.contributor_count !== null && repo.contributor_count !== undefined && (
                    <div className="rounded bg-[var(--color-gh-bg)] p-3">
                      <span className="mb-1 block text-xs text-[var(--color-gh-muted)]">Contributors</span>
                      {repo.contributor_count}
                    </div>
                  )}
                  {repo.latest_release && (
                    <div className="rounded bg-[var(--color-gh-bg)] p-3">
                      <span className="mb-1 block text-xs text-[var(--color-gh-muted)]">Latest Release</span>
                      {releaseHref ? (
                        <a
                          href={releaseHref}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--color-gh-accent)] hover:underline"
                        >
                          {repo.latest_release.tag} ({repo.latest_release.date})
                        </a>
                      ) : (
                        <span>{repo.latest_release.tag} ({repo.latest_release.date})</span>
                      )}
                    </div>
                  )}
                  {repo.commit_activity_52w && (
                    <div className="rounded bg-[var(--color-gh-bg)] p-3">
                      <span className="mb-1 block text-xs text-[var(--color-gh-muted)]">Activity (past year)</span>
                      {repo.commit_activity_52w.length} weeks tracked
                    </div>
                  )}
                </div>
              )}
              {repo.community_health && (
                <div className="mt-3 rounded bg-[var(--color-gh-bg)] p-3 text-sm">
                  <p>
                    <span className="text-[var(--color-gh-muted)]">Community readiness:</span> {repo.community_health.score}%
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-gh-muted)]">
                    Code of conduct: {boolBadge(repo.community_health.has_code_of_conduct)} · Contributing guide: {boolBadge(repo.community_health.has_contributing)} · License: {boolBadge(repo.community_health.has_license)} · README: {boolBadge(repo.community_health.has_readme)}
                  </p>
                </div>
              )}
              {cleanedReadme && (
                <div className="mt-3 rounded bg-[var(--color-gh-bg)] p-3 text-sm">
                  <p className="mb-1 text-xs text-[var(--color-gh-muted)]">README snippet</p>
                  <p className="leading-relaxed">{cleanedReadme}</p>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
