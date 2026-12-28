import { useStore } from '../../store/useStore';
import { getEffectiveCategory } from '../../lib/repoSelectors';
import { X, Filter, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export function FilterPills() {
  const { filters, setFilter, clearFilters, repos, repoOverrides } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          repos
            .map((r) => getEffectiveCategory(r, repoOverrides))
            .filter((c): c is string => Boolean(c))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [repos, repoOverrides]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isOpen]);

  const toggleArrayItem = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((i) => i !== item) : [...arr, item];

  const hasActiveFilters = filters.category.length > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Category Dropdown/Pill */}
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] px-3 py-1.5 text-sm text-[var(--color-gh-text)] transition-colors hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
        >
          <Filter className="h-3.5 w-3.5 text-[var(--color-gh-muted)]" />
          <span>Category</span>
          {filters.category.length > 0 && (
            <span className="rounded-full bg-[var(--color-gh-accent)] px-1.5 text-xs text-white">
              {filters.category.length}
            </span>
          )}
          <ChevronDown className="h-3.5 w-3.5 text-[var(--color-gh-muted)]" />
        </button>

        {isOpen && (
          <div
            role="menu"
            aria-label="Filter by category"
            className="absolute left-0 top-full z-50 mt-1 max-h-64 w-56 overflow-y-auto rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-xl"
          >
            <div className="space-y-1 p-2">
              {categories.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-[var(--color-gh-muted)]">No categories yet.</p>
              ) : (
                categories.map((c) => (
                  <label
                    key={c}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-[var(--color-gh-hover)]"
                  >
                    <input
                      type="checkbox"
                      checked={filters.category.includes(c)}
                      onChange={() => setFilter('category', toggleArrayItem(filters.category, c))}
                      className="rounded border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] text-[var(--color-gh-accent)] focus:ring-[var(--color-gh-accent)]"
                    />
                    {c}
                  </label>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Active category chips */}
      {filters.category.map((category) => (
        <button
          key={category}
          type="button"
          onClick={() => setFilter('category', filters.category.filter((item) => item !== category))}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--color-gh-accent)]/40 bg-[var(--color-gh-accent)]/10 px-2.5 py-1 text-xs font-medium text-[var(--color-gh-accent)] hover:bg-[var(--color-gh-accent)]/20"
          aria-label={`Remove ${category} filter`}
        >
          {category}
          <X className="h-3 w-3" />
        </button>
      ))}

      {/* Clear active filters */}
      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--color-gh-danger)] transition-colors hover:bg-[var(--color-gh-danger)]/10"
        >
          <X className="h-3 w-3" />
          Clear filters
        </button>
      )}
    </div>
  );
}
