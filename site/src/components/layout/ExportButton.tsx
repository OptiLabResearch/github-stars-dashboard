import { Download } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { getEffectiveCategory } from '../../lib/repoSelectors';
import { csvEscapeCell } from '../../lib/utils';
import type { RepoOverride, Repository, ViewMode } from '../../types';

interface ExportButtonProps {
  repos: Repository[];
  viewMode: ViewMode;
}

const CSV_COLUMNS = [
  'full_name',
  'html_url',
  'llm_category',
  'llm_summary',
  'personal_note',
  'stargazers_count',
  'forks_count',
  'days_since_push',
  'watch_candidate',
  'cleanup_candidate',
  'updated_at',
] as const;

function downloadFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function enrichForExport(repos: Repository[], repoOverrides: Record<string, RepoOverride>) {
  return repos.map((repo) => ({
    ...repo,
    llm_category: getEffectiveCategory(repo, repoOverrides),
    personal_note: repoOverrides[repo.full_name]?.note || null,
  }));
}

function toCsv(repos: Repository[], repoOverrides: Record<string, RepoOverride>): string {
  const header = CSV_COLUMNS.join(',');
  const lines = enrichForExport(repos, repoOverrides).map((repo) =>
    CSV_COLUMNS.map((column) => csvEscapeCell(repo[column])).join(',')
  );
  return [header, ...lines].join('\n');
}

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function buildExportName(viewMode: ViewMode, extension: 'json' | 'csv'): string {
  return `github-stars-dashboard-${viewMode}-${timestamp()}.${extension}`;
}

export function ExportButton({ repos, viewMode }: ExportButtonProps) {
  const repoOverrides = useStore((state) => state.repoOverrides);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() =>
          downloadFile(
            JSON.stringify(enrichForExport(repos, repoOverrides), null, 2),
            buildExportName(viewMode, 'json'),
            'application/json'
          )
        }
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-3 py-1.5 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
      >
        <Download className="h-3.5 w-3.5" />
        Save JSON
      </button>
      <button
        type="button"
        onClick={() =>
          downloadFile(
            toCsv(repos, repoOverrides),
            buildExportName(viewMode, 'csv'),
            'text/csv;charset=utf-8'
          )
        }
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-gh-border)] bg-[var(--color-gh-bg)] px-3 py-1.5 text-xs text-[var(--color-gh-muted)] hover:border-[var(--color-gh-muted)] hover:text-[var(--color-gh-strong)]"
      >
        <Download className="h-3.5 w-3.5" />
        Save spreadsheet
      </button>
    </div>
  );
}
