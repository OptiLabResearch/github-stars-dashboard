# GitHub Stars Dashboard

A clean, plain-English personal dashboard for browsing and organizing the public repositories starred by [OptiLabResearch](https://github.com/OptiLabResearch).

**Live dashboard:** <https://optilabresearch.github.io/github-stars-dashboard/>

Adapted from [Starboard](https://github.com/nsalvacao/starboard) (MIT). Designed for non-developers: projects are organized by **what they do** (everyday categories & plain-English summaries) rather than programming language or raw GitHub topics.

## Features

- **Search & filter** by name, description, summary, everyday category, or your personal notes.
- **Everyday categories:** `AI Assistants`, `Desktop Apps`, `Phone Apps`, `Privacy & Security`, `System Utilities`, `Self-Hosted`, `Web Tools`, `Data & Research`, `Media & Games`, `Guides & Resources`, and `Other`.
- **Personal notes & category overrides:** Customize a repo's category or add a note directly in its detail modal (saved in your browser and respected in search, filters, exports, and GitHub List plans).
- **Watch, Cleanup, Compare, Discover & Analytics tabs:** Spot recently starred active projects, find stale/archived repos, compare up to 6 projects side by side, discover similar unstarred projects (with hide/restore controls), and track growth trends and library health.
- **Safe GitHub Lists planning:** Review and adjust category assignments in the browser, download an approved JSON plan, and apply (or restore) it locally with `gh auth`. The static website never holds a write token.
- **Keyboard & mobile friendly:** Expandable mobile search bar, readable mobile card list, dark/light theme toggle, `/` to search, and `Ctrl/Cmd+K` command palette.

## Data and Privacy

- The refresh job reads public stars via `/users/{GITHUB_USERNAME}/starred` and keeps only repositories whose visibility is explicitly `public`.
- `scripts/build_site.py` enforces a second privacy gate before publishing `site/public/data/stars.json`.
- `scripts/discover_similar.py` filters out non-public sources and suggestions.
- GitHub credentials are never included in the published site.
- Enabling the optional `GH_MODELS_PAT` Actions secret (**Models: Read**) unlocks AI-generated plain-English summaries and categories; without it, the pipeline uses cleaned repository descriptions/README snippets and local category rules.
- Repository content is treated as untrusted input in the enrichment prompt and safely escaped in the UI (no raw HTML injection; `https://`-only external links; spreadsheet formula neutralization in CSV exports).

## Automation

- **Daily refresh** (`.github/workflows/refresh.yml`): Runs daily at 04:00 UTC, on code pushes (ignoring `**.md` and `LICENSE`), and manually via **Actions → Refresh GitHub Stars Dashboard**. Runs `pytest`, fetches public stars, enriches, updates rolling 365-day history, commits/pushes, then builds and deploys GitHub Pages.
- **Weekly discovery** (`.github/workflows/discover.yml`): Runs Mondays at 05:00 UTC and manually via **Actions → Rebuild Discovery Suggestions**. Shares a concurrency group with `refresh.yml` to prevent race conditions.

## Local Development

Requirements: Python 3.11+, Node.js 20+, and (for fetching/syncing) an authenticated GitHub CLI session.

```bash
# Python pipeline & tests
pip install -r requirements.txt
pytest -q

export GITHUB_TOKEN="$(gh auth token)"
export GITHUB_USERNAME=OptiLabResearch
python scripts/fetch_stars.py
python scripts/enrich_stars.py
python scripts/build_history.py
python scripts/build_site.py
python scripts/discover_similar.py

# Frontend
cd site
npm ci
npm run dev          # dev server
npm run test:run     # unit tests
npm run lint         # ESLint
npm run build        # type-check + production bundle for /github-stars-dashboard/
```

## Sync Approved Categories to GitHub Lists

1. In the dashboard, click **Review list plan**, adjust categories or uncheck items, and download `github-stars-lists-plan.json`.
2. Preview locally (no changes made):
   ```bash
   python scripts/sync_github_lists.py --plan /path/to/github-stars-lists-plan.json
   ```
3. Apply (backs up current memberships to ignored `list-sync-backups/` with `0o600` permissions, preserves existing lists, creates missing public lists up to GitHub's 32-list / 32-char limits, and verifies the result):
   ```bash
   python scripts/sync_github_lists.py --plan /path/to/github-stars-lists-plan.json --apply
   ```
4. Revert from a backup if needed:
   ```bash
   python scripts/sync_github_lists.py --restore list-sync-backups/<file>.json --apply
   ```

If GitHub reports a missing scope, run `gh auth refresh --hostname github.com --scopes user` and retry the preview.

## Documentation

- [AGENTS.md](AGENTS.md) — Architecture, commands, and invariants for AI agents and contributors.
- [CHANGELOG.md](CHANGELOG.md) — Summary of changes and fixes.
- [ROADMAP.md](ROADMAP.md) — Planned improvements and next steps.

## Upstream and License

Adapted from [nsalvacao/starboard](https://github.com/nsalvacao/starboard). The upstream MIT license is retained in [LICENSE](LICENSE).
