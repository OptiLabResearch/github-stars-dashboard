import { useStore } from '../../store/useStore';
import { getEffectiveCategory } from '../../lib/repoSelectors';
import { safeHttpsUrl } from '../../lib/utils';
import { useMemo } from 'react';
import { X, ExternalLink, Activity, Info, GitCompare } from 'lucide-react';

export function ComparePanel() {
  const { viewMode, selectedRepos, toggleSelection, clearSelection, repos, repoOverrides, openRepoModal } = useStore();

  const selectedData = useMemo(() => {
    const reposByFullName = new Map(repos.map((repo) => [repo.full_name, repo] as const));
    return selectedRepos
      .map((id) => reposByFullName.get(id))
      .filter((repo): repo is (typeof repos)[number] => repo !== undefined);
  }, [selectedRepos, repos]);

  const summary = useMemo(() => {
    if (selectedData.length === 0) {
      return {
        avgStars: 0,
        avgAge: 0,
        watchCount: 0,
        cleanupCount: 0,
      };
    }

    const totals = selectedData.reduce(
      (acc, repo) => ({
        stars: acc.stars + repo.stargazers_count,
        age: acc.age + (repo.days_since_push ?? 365),
        watch: acc.watch + Number(repo.watch_candidate),
        cleanup: acc.cleanup + Number(repo.cleanup_candidate),
      }),
      { stars: 0, age: 0, watch: 0, cleanup: 0 }
    );

    return {
      avgStars: Math.round(totals.stars / selectedData.length),
      avgAge: Math.round(totals.age / selectedData.length),
      watchCount: totals.watch,
      cleanupCount: totals.cleanup,
    };
  }, [selectedData]);

  if (viewMode !== 'compare' && selectedData.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-50 p-4">
      <div className="pointer-events-auto mx-auto flex w-full max-w-7xl flex-col overflow-hidden rounded-t-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--color-gh-border)] bg-gradient-to-r from-[var(--color-gh-hover)] to-[var(--color-gh-card)] px-6 py-3">
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-[var(--color-gh-accent)]" />
            <h3 className="font-semibold text-[var(--color-gh-strong)]">Compare Repos</h3>
            <span className="rounded-full bg-[var(--color-gh-bg)] px-2 py-0.5 text-xs font-medium text-[var(--color-gh-muted)] ring-1 ring-[var(--color-gh-border)]">
              {selectedData.length} / 6 selected
            </span>
          </div>
          <button
            type="button"
            onClick={clearSelection}
            className="rounded px-3 py-1 text-xs font-semibold text-[var(--color-gh-muted)] transition-colors hover:bg-[var(--color-gh-bg)] hover:text-[var(--color-gh-strong)]"
          >
            Clear All
          </button>
        </div>

        <div className="flex max-h-[60vh] flex-col overflow-auto bg-[var(--color-gh-bg)] p-6 backdrop-blur-xl">
          {selectedData.length > 0 && (
            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-3">
                <span className="text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Repos</span>
                <p className="mt-1 text-lg font-semibold text-[var(--color-gh-strong)]">{selectedData.length}</p>
              </div>
              <div className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-3">
                <span className="text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Avg Stars</span>
                <p className="mt-1 text-lg font-semibold text-[var(--color-gh-strong)]">{summary.avgStars.toLocaleString()}</p>
              </div>
              <div className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-3">
                <span className="text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Avg Days Since Update</span>
                <p className="mt-1 text-lg font-semibold text-[var(--color-gh-strong)]">{summary.avgAge}d</p>
              </div>
              <div className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-3">
                <span className="text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Watch / Cleanup</span>
                <p className="mt-1 text-lg font-semibold text-[var(--color-gh-strong)]">
                  {summary.watchCount} / {summary.cleanupCount}
                </p>
              </div>
            </div>
          )}

          {selectedData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-[var(--color-gh-muted)]">
              <Info className="mb-4 h-8 w-8 opacity-50" />
              <p>No repositories selected. Go to All Repos and check up to 6 boxes to compare them side by side.</p>
            </div>
          ) : (
            <div className="flex snap-x gap-4 overflow-x-auto pb-4">
              {selectedData.map((repo) => {
                const owner = repo.full_name.split('/')[0];
                const href = safeHttpsUrl(repo.html_url);
                const category = getEffectiveCategory(repo, repoOverrides) || 'Uncategorized';
                return (
                  <div
                    key={repo.full_name}
                    className="group relative w-80 flex-none snap-start overflow-hidden rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelection(repo.full_name)}
                      aria-label={`Remove ${repo.full_name} from compare`}
                      className="absolute right-3 top-3 rounded-md bg-[var(--color-gh-bg)]/90 p-1 text-[var(--color-gh-muted)] transition-all hover:bg-[var(--color-gh-danger)] hover:text-white focus-visible:opacity-100 md:opacity-70 md:group-hover:opacity-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="flex h-full flex-col border-t-2 border-t-blue-500 p-5">
                      <div className="mb-2 flex items-center gap-2 pr-8">
                        <img
                          src={`https://github.com/${encodeURIComponent(owner)}.png?size=32`}
                          alt=""
                          width={24}
                          height={24}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-6 w-6 rounded-md"
                        />
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer" className="truncate font-bold text-[var(--color-gh-accent)] hover:underline">
                            {repo.full_name.split('/')[1]}
                          </a>
                        ) : (
                          <span className="truncate font-bold text-[var(--color-gh-strong)]">{repo.full_name.split('/')[1]}</span>
                        )}
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${repo.full_name} on GitHub`}
                            className="text-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                      <span className="mb-2 w-fit rounded-full border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-2 py-0.5 text-[11px] text-[var(--color-gh-strong)]">
                        {category}
                      </span>
                      <p className="mb-4 line-clamp-3 flex-1 text-sm text-[var(--color-gh-muted)]">
                        {repo.llm_summary || repo.description || 'No summary available yet.'}
                      </p>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--color-gh-border)] pt-4">
                        <button
                          type="button"
                          onClick={() => openRepoModal(repo.full_name)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-gh-border)] px-2 py-1 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
                        >
                          View details
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="flex flex-col rounded bg-[var(--color-gh-bg)] p-2">
                          <span className="mb-1 text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Stars</span>
                          <span className="font-semibold text-yellow-500">{repo.stargazers_count.toLocaleString()}</span>
                        </div>
                        <div className="flex flex-col rounded bg-[var(--color-gh-bg)] p-2">
                          <span className="mb-1 text-xs uppercase tracking-wider text-[var(--color-gh-muted)]">Updated</span>
                          <span className="flex items-center gap-1 font-semibold text-[var(--color-gh-strong)]">
                            <Activity className="h-3 w-3 text-green-400" /> {repo.days_since_push === null ? 'Unknown' : `${repo.days_since_push}d ago`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
