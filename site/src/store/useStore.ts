import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Repository, ViewMode, Preferences, SortCriterion, RepoFilters, RepoOverride } from '../types';

interface AppState {
  // Data
  repos: Repository[];
  isLoading: boolean;
  error: string | null;
  fetchRepos: () => Promise<void>;

  // UI State
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;

  searchQuery: string;
  setSearchQuery: (query: string) => void;

  filters: RepoFilters;
  setFilter: (key: keyof RepoFilters, values: string[]) => void;
  clearFilters: () => void;

  // Sorting
  sortCriteria: SortCriterion[];
  setSortCriteria: (criteria: SortCriterion[]) => void;
  clearSort: () => void;

  // Repo details modal
  activeRepoFullName: string | null;
  openRepoModal: (repoFullName: string) => void;
  closeRepoModal: () => void;

  // Preferences
  preferences: Preferences;
  setPreferences: (prefs: Partial<Preferences>) => void;

  // Local user overrides (manual category + personal notes, persisted in browser)
  repoOverrides: Record<string, RepoOverride>;
  setRepoOverride: (fullName: string, override: RepoOverride) => void;
  clearRepoOverride: (fullName: string) => void;

  // Dismissed Discover suggestions (persisted in browser)
  dismissedSuggestions: string[];
  dismissSuggestion: (fullName: string) => void;
  clearDismissedSuggestions: () => void;

  // Selection & Compare
  selectedRepos: string[];
  toggleSelection: (repoId: string) => void;
  clearSelection: () => void;
}

let _fetchInFlight = false;

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      repos: [],
      isLoading: true,
      error: null,
      fetchRepos: async () => {
        if (_fetchInFlight) return;
        _fetchInFlight = true;
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`${import.meta.env.BASE_URL}data/stars.json`);
          if (!res.ok) throw new Error(`Failed to fetch stars data: ${res.status} ${res.statusText}`);
          const data: unknown = await res.json();
          if (!Array.isArray(data)) {
            throw new Error('Stars data payload is malformed');
          }
          set({ repos: data as Repository[], isLoading: false, error: null });
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : 'Failed to fetch stars data';
          set({ error: errorMessage, isLoading: false });
        } finally {
          _fetchInFlight = false;
        }
      },

      viewMode: 'all',
      setViewMode: (mode) => set({ viewMode: mode }),

      searchQuery: '',
      setSearchQuery: (query) => set({ searchQuery: query }),

      filters: { category: [] },
      setFilter: (key, values) =>
        set((state) => ({
          filters: { ...state.filters, [key]: values },
        })),
      clearFilters: () => set({ filters: { category: [] } }),

      sortCriteria: [],
      setSortCriteria: (criteria) => set({ sortCriteria: criteria }),
      clearSort: () => set({ sortCriteria: [] }),

      activeRepoFullName: null,
      openRepoModal: (repoFullName) => set({ activeRepoFullName: repoFullName }),
      closeRepoModal: () => set({ activeRepoFullName: null }),

      preferences: { theme: 'dark' },
      setPreferences: (prefs) =>
        set((state) => ({
          preferences: { ...state.preferences, ...prefs },
        })),

      repoOverrides: {},
      setRepoOverride: (fullName, override) =>
        set((state) => {
          const next = { ...state.repoOverrides[fullName], ...override };
          const hasCategory = Boolean(next.category && next.category.trim());
          const hasNote = Boolean(next.note && next.note.trim());
          if (!hasCategory && !hasNote) {
            const copy = { ...state.repoOverrides };
            delete copy[fullName];
            return { repoOverrides: copy };
          }
          return {
            repoOverrides: {
              ...state.repoOverrides,
              [fullName]: {
                ...(hasCategory ? { category: next.category!.trim() } : {}),
                ...(hasNote ? { note: next.note!.trim() } : {}),
              },
            },
          };
        }),
      clearRepoOverride: (fullName) =>
        set((state) => {
          const copy = { ...state.repoOverrides };
          delete copy[fullName];
          return { repoOverrides: copy };
        }),

      dismissedSuggestions: [],
      dismissSuggestion: (fullName) =>
        set((state) =>
          state.dismissedSuggestions.includes(fullName)
            ? {}
            : { dismissedSuggestions: [...state.dismissedSuggestions, fullName] }
        ),
      clearDismissedSuggestions: () => set({ dismissedSuggestions: [] }),

      selectedRepos: [],
      toggleSelection: (repoId) =>
        set((state) => {
          const sel = state.selectedRepos;
          if (sel.includes(repoId)) return { selectedRepos: sel.filter((id) => id !== repoId) };
          if (sel.length >= 6) return {}; // max 6 slots for comparison
          return { selectedRepos: [...sel, repoId] };
        }),
      clearSelection: () => set({ selectedRepos: [] }),
    }),
    {
      name: 'github-stars-dashboard-storage',
      partialize: (state) => ({
        preferences: state.preferences,
        repoOverrides: state.repoOverrides,
        dismissedSuggestions: state.dismissedSuggestions,
      }),
    }
  )
);
