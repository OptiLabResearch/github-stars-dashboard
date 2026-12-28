import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Repository } from '../../types';
import { ListSyncPlanButton } from './ListSyncPlanButton';

function makeRepo(fullName: string, category: string): Repository {
  return {
    full_name: fullName,
    html_url: `https://github.com/${fullName}`,
    description: `${fullName} description`,
    language: 'TypeScript',
    topics: [],
    stargazers_count: 10,
    forks_count: 2,
    open_issues_count: 0,
    archived: false,
    fork: false,
    default_branch: 'main',
    pushed_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
    starred_at: '2026-04-01T00:00:00Z',
    days_since_push: 7,
    recent_star: false,
    recent_activity: true,
    stale: false,
    watch_candidate: true,
    cleanup_candidate: false,
    llm_category: category,
    llm_summary: `${fullName} summary`,
    llm_watch_note: null,
    llm_model: 'github-metadata-fallback',
    llm_status: 'fallback',
    llm_enriched_at: null,
    llm_content_hash: 'hash',
  };
}

describe('ListSyncPlanButton', () => {
  it('exports only checked assignments with the reviewed list name', async () => {
    const user = userEvent.setup();
    let downloadedBlob: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      downloadedBlob = blob;
      return 'blob:approved-plan';
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const repos = [makeRepo('org/first', 'System Utilities'), makeRepo('org/second', 'AI Assistants')];

    render(<ListSyncPlanButton repos={repos} />);
    await user.click(screen.getByRole('button', { name: /review list plan/i }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('checkbox', { name: /approve org\/first/i }));
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /github list for org\/second/i }), 'System Utilities');
    await user.click(within(dialog).getByRole('button', { name: /download approved plan/i }));

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(downloadedBlob).not.toBeNull();
    expect(JSON.parse(await downloadedBlob!.text())).toMatchObject({
      version: 1,
      username: 'OptiLabResearch',
      assignments: [{ repository: 'org/second', list: 'System Utilities' }],
    });
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });
});
