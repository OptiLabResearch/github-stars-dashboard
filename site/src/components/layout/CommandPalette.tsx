import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store/useStore';
import { Command } from 'lucide-react';
import { cn } from '../../lib/utils';

interface PaletteAction {
  id: string;
  label: string;
  group: 'Navigation' | 'Actions';
  run: () => void;
}

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const { setViewMode, clearFilters, preferences, setPreferences } = useStore();

  const actions = useMemo<PaletteAction[]>(
    () => [
      { id: 'nav-all', label: 'Go to All Repos', group: 'Navigation', run: () => setViewMode('all') },
      { id: 'nav-watch', label: 'Go to Watch', group: 'Navigation', run: () => setViewMode('watch') },
      { id: 'nav-discover', label: 'Go to Discover', group: 'Navigation', run: () => setViewMode('discover') },
      { id: 'nav-compare', label: 'Go to Compare', group: 'Navigation', run: () => setViewMode('compare') },
      { id: 'nav-analytics', label: 'Go to Analytics', group: 'Navigation', run: () => setViewMode('analytics') },
      { id: 'nav-cleanup', label: 'Go to Cleanup', group: 'Navigation', run: () => setViewMode('cleanup') },
      {
        id: 'act-theme',
        label: preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        group: 'Actions',
        run: () => setPreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' }),
      },
      { id: 'act-clear-filters', label: 'Clear category filters', group: 'Actions', run: () => clearFilters() },
    ],
    [setViewMode, clearFilters, preferences.theme, setPreferences]
  );

  const filtered = useMemo(
    () => actions.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase())),
    [actions, query]
  );

  const close = () => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
    previousFocusRef.current?.focus();
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => {
          if (!open) {
            previousFocusRef.current = document.activeElement as HTMLElement | null;
            setActiveIndex(0);
          }
          return !open;
        });
        return;
      }

      if (e.key === '/' && !isOpen) {
        const tag = document.activeElement?.tagName;
        const isEditable =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          (document.activeElement as HTMLElement)?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          const desktopSearch = document.getElementById('search');
          const mobileSearch = document.getElementById('search-mobile');
          if (desktopSearch && desktopSearch.offsetParent !== null) {
            desktopSearch.focus();
          } else {
            mobileSearch?.focus();
          }
        }
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length === 0 ? 0 : (idx + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        close();
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [isOpen, filtered, activeIndex]);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="fixed left-1/2 top-[20%] z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] shadow-2xl"
      >
        <div className="flex items-center border-b border-[var(--color-gh-border)] px-4 py-3">
          <Command className="mr-3 h-4 w-4 text-[var(--color-gh-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            aria-label="Type a command"
            className="flex-1 border-none bg-transparent text-[var(--color-gh-strong)] outline-none placeholder:text-[var(--color-gh-muted)]"
            placeholder="Type a command or jump to a view..."
          />
        </div>
        <div role="listbox" className="max-h-[300px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-[var(--color-gh-muted)]">No matching commands.</p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  item.run();
                  close();
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors',
                  idx === activeIndex
                    ? 'bg-[var(--color-gh-accent)] text-white'
                    : 'text-[var(--color-gh-text)] hover:bg-[var(--color-gh-hover)]'
                )}
              >
                <span>{item.label}</span>
                <span className={cn('text-[10px] uppercase tracking-wider', idx === activeIndex ? 'text-white/80' : 'text-[var(--color-gh-muted)]')}>
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}
