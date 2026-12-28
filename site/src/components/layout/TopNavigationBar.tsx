import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { useStore } from '../../store/useStore';
import { Search, GitMerge, LayoutGrid, Eye, Sparkles, Trash2, GitCompare, Moon, Sun, BarChart3, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ViewMode } from '../../types';

export function TopNavigationBar() {
  const { viewMode, setViewMode, searchQuery, setSearchQuery, repos, preferences, setPreferences } = useStore();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const isDarkTheme = preferences.theme === 'dark';

  const watchCount = useMemo(() => repos.filter(r => r.watch_candidate).length, [repos]);
  const cleanupCount = useMemo(() => repos.filter(r => r.cleanup_candidate).length, [repos]);

  const tabs: { id: ViewMode; label: string; icon: ReactNode; count?: number }[] = [
    { id: 'all', label: 'All Repos', icon: <LayoutGrid className="w-4 h-4" />, count: repos.length },
    { id: 'watch', label: 'Watch', icon: <Eye className="w-4 h-4" />, count: watchCount },
    { id: 'discover', label: 'Discover', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'compare', label: 'Compare', icon: <GitCompare className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'cleanup', label: 'Cleanup', icon: <Trash2 className="w-4 h-4" />, count: cleanupCount },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--color-gh-border)] bg-[var(--color-gh-bg)]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <GitMerge className="h-5 w-5 shrink-0 text-[var(--color-gh-strong)]" />
            <span className="hidden text-base font-bold tracking-tight text-[var(--color-gh-strong)] sm:inline">
              Star Library
            </span>
          </div>

          {/* Nav Tabs with subtle right-edge scroll cue */}
          <div className="relative min-w-0 flex-1">
            <nav
              aria-label="Primary navigation"
              className="no-scrollbar flex items-center gap-1 overflow-x-auto scroll-smooth pr-6"
            >
              {tabs.map((tab) => {
                const isActive = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setViewMode(tab.id)}
                    className={cn(
                      'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[var(--color-gh-hover)] text-[var(--color-gh-strong)]'
                        : 'text-[var(--color-gh-muted)] hover:bg-[var(--color-gh-hover)]/50 hover:text-[var(--color-gh-strong)]'
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="rounded-full bg-[var(--color-gh-border)] px-1.5 py-0.5 text-[11px] leading-none">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[var(--color-gh-bg)] to-transparent lg:hidden"
            />
          </div>

          {/* Search & Actions */}
          <div className="flex shrink-0 items-center justify-end gap-2">
            <div className="relative hidden w-44 sm:block lg:w-56 xl:w-64 group">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-gh-muted)] group-focus-within:text-[var(--color-gh-accent)]" />
              <input
                id="search"
                type="search"
                aria-label="Search repositories"
                placeholder="Search repos... (/)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] py-1.5 pl-9 pr-3 text-sm text-[var(--color-gh-text)] placeholder-[var(--color-gh-muted)] transition-all focus:border-[var(--color-gh-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--color-gh-accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((open) => !open)}
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] p-2 text-[var(--color-gh-text)] transition-colors hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)] sm:hidden"
              aria-label={mobileSearchOpen ? 'Hide search' : 'Search repositories'}
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPreferences({ theme: isDarkTheme ? 'light' : 'dark' })}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-2.5 py-1.5 text-sm text-[var(--color-gh-text)] transition-colors hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
              aria-label={isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden xl:inline">{isDarkTheme ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* Mobile expandable search bar */}
        {mobileSearchOpen && (
          <div className="pb-3 sm:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-gh-muted)]" />
              <input
                id="search-mobile"
                type="search"
                autoFocus
                aria-label="Search repositories"
                placeholder="Search by name, summary, or note..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] py-2 pl-9 pr-3 text-sm text-[var(--color-gh-text)] placeholder-[var(--color-gh-muted)] focus:border-[var(--color-gh-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--color-gh-accent)]"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
