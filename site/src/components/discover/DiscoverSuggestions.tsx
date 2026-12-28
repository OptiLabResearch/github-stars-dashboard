import { ExternalLink, EyeOff, Star, GitFork } from 'lucide-react';
import { safeHttpsUrl } from '../../lib/utils';
import type { DiscoveryEntry } from '../../lib/discovery';

interface DiscoverSuggestionsProps {
  entry: DiscoveryEntry;
  rank: number;
  onDismiss?: (fullName: string) => void;
}

function formatCount(value: number): string {
  return value.toLocaleString();
}

export function DiscoverSuggestions({ entry, rank, onDismiss }: DiscoverSuggestionsProps) {
  const sourceHref = safeHttpsUrl(entry.source.html_url);

  return (
    <section className="rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-card)] p-4 shadow-sm">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-gh-muted)]">
              #{rank}
            </span>
            <h2 className="truncate text-base font-semibold text-[var(--color-gh-strong)]">
              Because you starred {entry.source.full_name}
            </h2>
          </div>
          <p className="max-w-4xl text-sm text-[var(--color-gh-muted)]">
            {entry.source.description || 'No description available.'}
          </p>
          <p className="text-xs text-[var(--color-gh-muted)]">
            {formatCount(entry.source.stargazers_count)} stars
          </p>
        </div>

        {sourceHref && (
          <a
            href={sourceHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-fit shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-gh-muted)] transition-colors hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
          >
            Open saved repo
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </header>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {entry.suggestions.map((suggestion) => {
          const suggestionHref = safeHttpsUrl(suggestion.html_url);
          const matchReason =
            suggestion.matched_keywords && suggestion.matched_keywords.length > 0
              ? `Similar focus: ${suggestion.matched_keywords.slice(0, 3).join(', ')}`
              : suggestion.matched_topics.length > 0
                ? `Related to: ${suggestion.matched_topics.slice(0, 3).join(', ')}`
                : 'Related project';

          return (
            <article
              key={suggestion.full_name}
              className="flex flex-col rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[var(--color-gh-strong)]">
                    {suggestion.full_name}
                  </h3>
                  <p className="mt-1 flex flex-wrap gap-2 text-xs text-[var(--color-gh-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-yellow-500" />
                      {formatCount(suggestion.stargazers_count)} stars
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3.5 w-3.5 text-[var(--color-gh-success)]" />
                      {formatCount(suggestion.forks_count)} forks
                    </span>
                  </p>
                </div>
                {onDismiss && (
                  <button
                    type="button"
                    onClick={() => onDismiss(suggestion.full_name)}
                    aria-label={`Hide ${suggestion.full_name}`}
                    title="Hide this suggestion"
                    className="rounded p-1 text-[var(--color-gh-muted)] hover:bg-[var(--color-gh-hover)] hover:text-[var(--color-gh-strong)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <p className="mt-2 line-clamp-2 flex-1 text-sm text-[var(--color-gh-muted)]">
                {suggestion.description || 'No description available.'}
              </p>

              <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--color-gh-muted)]">
                <span className="truncate">{matchReason}</span>
                {suggestionHref && (
                  <a
                    href={suggestionHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--color-gh-border)] px-2.5 py-1 font-medium text-[var(--color-gh-muted)] transition-colors hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
                  >
                    Open repo
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
