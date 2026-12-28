import { useStore } from '../../store/useStore';
import { X, Filter, ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';

export function FilterPills() {
  const { filters, setFilter, clearFilters, repos } = useStore();
  const [isOpen, setIsOpen] = useState(false);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(repos.map((r) => r.llm_category).filter((c): c is string => Boolean(c)))
      ).sort((a, b) => a.localeCompare(b)),
    [repos]
  );

  const toggleArrayItem = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((i) => i !== item) : [...arr, item];

  const hasActiveFilters =
    filters.category.length > 0 ||
    filters.language.length > 0 ||
    filters.status.length > 0 ||
    filters.topics.length > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Category Dropdown/Pill */}
      <div className="relative">
        <button
          type="button"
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
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
        )}
        <div
          className={`absolute left-0 top-full z-50 mt-1 max-h-64 w-56 overflow-y-auto rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-xl transition-all ${
            isOpen ? 'visible opacity-100' : 'invisible opacity-0'
          }`}
        >
          <div className="space-y-1 p-2">
            {categories.map((c) => (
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
            ))}
          </div>
        </div>
      </div>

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
