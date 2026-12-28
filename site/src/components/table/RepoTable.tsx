import { useStore } from '../../store/useStore';
import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ArrowUpDown, Clock, GitFork, Star, StickyNote } from 'lucide-react';
import { cn, safeHttpsUrl } from '../../lib/utils';
import type { Repository, SortKey } from '../../types';
import { getEffectiveCategory, updateSortCriteria } from '../../lib/repoSelectors';

interface RepoTableProps {
  repos: Repository[];
}

interface SortableHeaderProps {
  label: string;
  sortKey: SortKey;
  className?: string;
  onSort: (key: SortKey, isMultiSort: boolean) => void;
}

function RepoAvatar({ owner, size = 20 }: { owner: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-gh-border)] text-[10px] font-semibold uppercase text-[var(--color-gh-strong)]"
      >
        {owner.charAt(0)}
      </span>
    );
  }
  return (
    <img
      src={`https://github.com/${encodeURIComponent(owner)}.png?size=${size * 2}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-5 w-5 shrink-0 rounded-full"
    />
  );
}

function SortableHeader({ label, sortKey, className, onSort }: SortableHeaderProps) {
  const sortCriteria = useStore((state) => state.sortCriteria);
  const activeIndex = sortCriteria.findIndex((criterion) => criterion.key === sortKey);
  const activeCriterion = activeIndex >= 0 ? sortCriteria[activeIndex] : null;
  const ariaSort = activeCriterion
    ? activeCriterion.direction === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  return (
    <div role="columnheader" aria-sort={ariaSort}>
      <button
        type="button"
        onClick={(event) => onSort(sortKey, event.shiftKey)}
        className={cn(
          'inline-flex items-center gap-1 text-left transition-colors hover:text-[var(--color-gh-strong)]',
          className
        )}
        title="Click to sort, Shift+Click for multi-sort"
      >
        <span>{label}</span>
        {activeCriterion ? (
          activeCriterion.direction === 'asc' ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" />
        )}
        {activeIndex >= 0 && (
          <span className="rounded bg-[var(--color-gh-border)] px-1 text-[10px]">{activeIndex + 1}</span>
        )}
      </button>
    </div>
  );
}

export function RepoTable({ repos }: RepoTableProps) {
  'use no memo'; // useVirtualizer returns functions incompatible with React Compiler memoization
  const {
    selectedRepos,
    toggleSelection,
    openRepoModal,
    sortCriteria,
    setSortCriteria,
    repoOverrides,
  } = useStore();

  const filteredRepos = useMemo(() => repos, [repos]);
  const parentRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/incompatible-library -- 'use no memo' already opts this component out of React Compiler
  const rowVirtualizer = useVirtualizer({
    count: filteredRepos.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 78,
    overscan: 8,
  });

  const onSort = (key: SortKey, isMultiSort: boolean) => {
    setSortCriteria(updateSortCriteria(sortCriteria, key, isMultiSort));
  };

  const firstSix = filteredRepos.slice(0, 6);
  const allFirstSixSelected =
    firstSix.length > 0 && firstSix.every((r) => selectedRepos.includes(r.full_name));

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-sm">
      {/* Desktop horizontal wrapper keeps columns readable on narrow screens */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[700px]">
          {/* Header */}
          <div
            role="row"
            className="grid grid-cols-[auto_2fr_1fr_90px_90px] items-center gap-4 border-b border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] p-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-gh-muted)] lg:grid-cols-[auto_2fr_1fr_1.5fr_90px_90px]"
          >
            <div className="flex w-8 items-center justify-center">
              <input
                type="checkbox"
                checked={allFirstSixSelected}
                onChange={(e) => {
                  if (e.target.checked) {
                    const remainingSlots = Math.max(0, 6 - selectedRepos.length);
                    firstSix
                      .filter((r) => !selectedRepos.includes(r.full_name))
                      .slice(0, remainingSlots)
                      .forEach((r) => toggleSelection(r.full_name));
                  } else {
                    firstSix.forEach((r) => {
                      if (selectedRepos.includes(r.full_name)) toggleSelection(r.full_name);
                    });
                  }
                }}
                title="Select up to 6 repositories for comparison"
                aria-label="Select first 6 repositories"
                className="rounded border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] text-[var(--color-gh-accent)] focus:ring-[var(--color-gh-accent)]"
              />
            </div>
            <SortableHeader label="Repository" sortKey="full_name" onSort={onSort} />
            <SortableHeader label="Category" sortKey="llm_category" onSort={onSort} />
            <div className="hidden lg:block">
              <SortableHeader label="Summary" sortKey="llm_summary" onSort={onSort} />
            </div>
            <div className="text-right">
              <SortableHeader label="Stars" sortKey="stargazers_count" className="w-full justify-end" onSort={onSort} />
            </div>
            <div className="text-right">
              <SortableHeader label="Updated" sortKey="days_since_push" className="w-full justify-end" onSort={onSort} />
            </div>
          </div>

          {/* Bounded scroll viewport so virtualization actually works */}
          <div ref={parentRef} className="h-[calc(100vh-20rem)] min-h-[24rem] overflow-auto">
            {filteredRepos.length === 0 ? (
              <div className="flex h-full items-center justify-center p-8 text-sm text-[var(--color-gh-muted)]">
                No repositories match your current search or category filter.
              </div>
            ) : (
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                  const repo = filteredRepos[virtualItem.index];
                  const owner = repo.full_name.split('/')[0];
                  const href = safeHttpsUrl(repo.html_url);
                  const category = getEffectiveCategory(repo, repoOverrides) || 'Uncategorized';
                  const hasNote = Boolean(repoOverrides[repo.full_name]?.note);
                  const isAi = category === 'AI Assistants';

                  return (
                    <div
                      key={repo.full_name}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${virtualItem.size}px`,
                        transform: `translateY(${virtualItem.start}px)`,
                      }}
                      className="group grid cursor-pointer grid-cols-[auto_2fr_1fr_90px_90px] items-center gap-4 overflow-hidden border-b border-[var(--color-gh-border)] px-4 py-3 transition-colors hover:bg-[var(--color-gh-hover)] lg:grid-cols-[auto_2fr_1fr_1.5fr_90px_90px]"
                      onClick={() => openRepoModal(repo.full_name)}
                    >
                      <div className="flex w-8 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={selectedRepos.includes(repo.full_name)}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) => {
                            event.stopPropagation();
                            toggleSelection(repo.full_name);
                          }}
                          aria-label={`Select ${repo.full_name} for comparison`}
                          className="rounded border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] focus:ring-[var(--color-gh-accent)]"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <RepoAvatar owner={owner} size={20} />
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openRepoModal(repo.full_name);
                            }}
                            className="truncate text-left text-sm font-semibold text-[var(--color-gh-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-gh-accent)]"
                          >
                            {repo.full_name}
                          </button>
                          {hasNote && (
                            <span title="Has personal note" aria-label="Has personal note">
                              <StickyNote className="h-3.5 w-3.5 shrink-0 text-[var(--color-gh-accent)]" />
                            </span>
                          )}
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${repo.full_name} on GitHub`}
                              onClick={(event) => event.stopPropagation()}
                              className="shrink-0 text-[10px] text-[var(--color-gh-muted)] opacity-0 hover:text-[var(--color-gh-strong)] group-hover:opacity-100 focus-visible:opacity-100"
                            >
                              ↗
                            </a>
                          )}
                        </div>
                        <div className="mt-1 truncate text-xs text-[var(--color-gh-muted)]">{repo.description}</div>
                      </div>

                      <div className="flex min-w-0 items-center">
                        <span
                          className={cn(
                            'w-fit truncate rounded-full border px-2.5 py-1 text-xs font-medium',
                            isAi
                              ? 'border-purple-200 bg-purple-100 text-purple-700 dark:border-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
                              : 'border-[var(--color-gh-border)] bg-[var(--color-gh-border)] text-[var(--color-gh-strong)]'
                          )}
                        >
                          {category}
                        </span>
                      </div>

                      <div className="hidden min-w-0 overflow-hidden pr-2 lg:block">
                        <p className="line-clamp-2 text-xs italic leading-relaxed text-[var(--color-gh-muted)]">
                          {repo.llm_summary || 'No summary yet.'}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 text-right">
                        <div className="flex items-center gap-1 text-xs text-[var(--color-gh-text)]">
                          <Star className="h-3 w-3 text-yellow-500" /> {repo.stargazers_count.toLocaleString()}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-[var(--color-gh-muted)]">
                          <GitFork className="h-3 w-3" /> {repo.forks_count.toLocaleString()}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 text-right">
                        <div className="flex items-center gap-1 text-xs text-[var(--color-gh-text)]">
                          <Clock className="h-3 w-3" /> {repo.days_since_push === null ? '—' : `${repo.days_since_push}d`}
                        </div>
                        {repo.cleanup_candidate && (
                          <div className="mt-1 rounded bg-[var(--color-gh-danger)]/10 px-1.5 py-0.5 text-xs font-medium text-[var(--color-gh-danger)]">
                            Cleanup
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile card list (readable at 375px with zero column crushing) */}
      <div className="divide-y divide-[var(--color-gh-border)] md:hidden">
        {filteredRepos.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--color-gh-muted)]">
            No repositories match your current search or category filter.
          </div>
        ) : (
          filteredRepos.map((repo) => {
            const owner = repo.full_name.split('/')[0];
            const category = getEffectiveCategory(repo, repoOverrides) || 'Uncategorized';
            const isAi = category === 'AI Assistants';

            return (
              <article key={repo.full_name} className="space-y-2 p-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedRepos.includes(repo.full_name)}
                    onChange={() => toggleSelection(repo.full_name)}
                    aria-label={`Select ${repo.full_name} for comparison`}
                    className="mt-1 rounded border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] focus:ring-[var(--color-gh-accent)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <RepoAvatar owner={owner} size={20} />
                      <button
                        type="button"
                        onClick={() => openRepoModal(repo.full_name)}
                        className="truncate text-left text-sm font-semibold text-[var(--color-gh-accent)] hover:underline"
                      >
                        {repo.full_name}
                      </button>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--color-gh-muted)]">
                      {repo.llm_summary || repo.description || 'No summary yet.'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--color-gh-muted)]">
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 font-medium',
                          isAi
                            ? 'border-purple-200 bg-purple-100 text-purple-700 dark:border-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
                            : 'border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] text-[var(--color-gh-strong)]'
                        )}
                      >
                        {category}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 text-yellow-500" /> {repo.stargazers_count.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {repo.days_since_push === null ? '—' : `${repo.days_since_push}d`}
                      </span>
                      {repo.cleanup_candidate && (
                        <span className="rounded bg-[var(--color-gh-danger)]/10 px-1.5 py-0.5 font-medium text-[var(--color-gh-danger)]">
                          Cleanup
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
