import { lazy, Suspense, useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { RepoTable } from '../table/RepoTable';
import { ComparePanel } from '../compare/ComparePanel';
import { useUrlSync } from '../../hooks/useUrlSync';
import { getEffectiveCategory, getVisibleRepos } from '../../lib/repoSelectors';
import { StatsStrip } from './StatsStrip';
import { FilterPills } from './FilterPills';
import { ExportButton } from './ExportButton';
import { ListSyncPlanButton } from './ListSyncPlanButton';

const DiscoverEngine = lazy(() =>
  import('../discover/DiscoverEngine').then((mod) => ({ default: mod.DiscoverEngine }))
);
const AnalyticsWorkspace = lazy(() =>
  import('../analytics/AnalyticsWorkspace').then((mod) => ({ default: mod.AnalyticsWorkspace }))
);
const RepoDetailModal = lazy(() =>
  import('./RepoDetailModal').then((mod) => ({ default: mod.RepoDetailModal }))
);

function SectionFallback({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-lg border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-12 text-sm text-[var(--color-gh-muted)]">
      <Loader2 className="mr-3 h-5 w-5 animate-spin text-[var(--color-gh-accent)]" />
      {label}
    </div>
  );
}

export function MainWorkspace({ isLoading }: { isLoading: boolean }) {
  useUrlSync();
  const {
    repos,
    viewMode,
    filters,
    searchQuery,
    sortCriteria,
    repoOverrides,
    activeRepoFullName,
    closeRepoModal,
    selectedRepos,
    error,
  } = useStore();

  const visibleRepos = useMemo(
    () =>
      getVisibleRepos({
        repos,
        viewMode,
        searchQuery,
        filters,
        sortCriteria,
        repoOverrides,
      }),
    [repos, viewMode, searchQuery, filters, sortCriteria, repoOverrides]
  );

  const allCategories = useMemo(
    () =>
      Array.from(
        new Set(
          repos
            .map((repo) => getEffectiveCategory(repo, repoOverrides))
            .filter((value): value is string => Boolean(value))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [repos, repoOverrides]
  );

  const activeRepo = useMemo(
    () => repos.find((repo) => repo.full_name === activeRepoFullName) || null,
    [repos, activeRepoFullName]
  );

  const hasCompareTray = viewMode === 'compare' || selectedRepos.length > 0;

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center rounded-lg border border-[var(--color-gh-danger)] bg-[var(--color-gh-danger)]/10 p-8 text-center text-[var(--color-gh-danger)]">
        <p>Failed to load repositories: {error}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-[var(--color-gh-muted)]">
        <Loader2 className="mb-4 h-8 w-8 animate-spin text-[var(--color-gh-accent)]" />
        <p>Loading your Star Library...</p>
      </div>
    );
  }

  const renderView = () => {
    switch (viewMode) {
      case 'discover':
        return (
          <Suspense fallback={<SectionFallback label="Loading suggestions…" />}>
            <DiscoverEngine />
          </Suspense>
        );
      case 'analytics':
        return (
          <Suspense fallback={<SectionFallback label="Loading charts…" />}>
            <AnalyticsWorkspace repos={repos} visibleRepos={visibleRepos} />
          </Suspense>
        );
      case 'compare':
      case 'all':
      case 'cleanup':
      case 'watch':
      default:
        return (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex flex-col gap-3">
              <StatsStrip repos={visibleRepos} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FilterPills />
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <ExportButton repos={visibleRepos} viewMode={viewMode} />
                  <ListSyncPlanButton repos={visibleRepos} allCategories={allCategories} />
                </div>
              </div>
            </div>
            <RepoTable repos={visibleRepos} />
          </div>
        );
    }
  };

  return (
    <div className={hasCompareTray ? 'flex min-h-0 flex-1 flex-col pb-72' : 'flex min-h-0 flex-1 flex-col'}>
      {renderView()}
      <ComparePanel />
      {activeRepo && (
        <Suspense fallback={null}>
          <RepoDetailModal repo={activeRepo} isOpen={Boolean(activeRepo)} onClose={closeRepoModal} />
        </Suspense>
      )}
    </div>
  );
}
