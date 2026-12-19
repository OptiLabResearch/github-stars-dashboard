# GitHub Stars Dashboard

A personal dashboard for browsing and understanding the public repositories starred by [OptiLabResearch](https://github.com/OptiLabResearch).

**Live dashboard:** <https://optilabresearch.github.io/github-stars-dashboard/>

This project adapts [Starboard](https://github.com/nsalvacao/starboard), an MIT-licensed dashboard and data pipeline. It keeps Starboard's searchable React interface, summaries, categories, health indicators, comparisons, analytics, and GitHub Pages deployment, then adds a reviewed GitHub List export and a local sync command.

## Features

- Search repositories by name, description, topic, or summary.
- Filter and sort by category, language, topics, popularity, and activity.
- Read short project summaries and see archive and activity signals.
- Review suggested categories and choose which ones to export as a GitHub List plan.
- Apply an approved plan locally through GitHub CLI. The website never receives a write token.
- Refresh public stars daily with GitHub Actions and publish through GitHub Pages.

## Data and privacy

The refresh job reads the public stars for `GITHUB_USERNAME` and only stores entries whose repository visibility is explicitly `public`. Private and internal repository details are excluded before the canonical data file is written. The site publishes repository metadata and generated summaries; GitHub credentials are never included in the published site.

The GitHub Models enrichment step uses the optional `GH_MODELS_PAT` Actions secret. Without it, the dashboard still builds with repository descriptions, README excerpts, and local category suggestions. Add a fine-grained token with **Models: Read** permission under **Settings → Secrets and variables → Actions** to enable generated summaries and categories.

Repository content is treated as untrusted input by the enrichment prompt. Review summaries before relying on them.

## GitHub setup

The repository is configured for Pages with **Settings → Pages → Build and deployment → GitHub Actions**. The daily refresh can also be started manually from **Actions → Refresh GitHub Stars Dashboard → Run workflow**.

The workflow uses its repository-scoped `GITHUB_TOKEN` to read public GitHub data and update this repository's generated data. It does not need a personal GitHub token. `GH_MODELS_PAT` is optional and is only used for model enrichment.

## Local development

Requirements: Python 3.11+, Node.js 20+, and an authenticated GitHub CLI session.

```bash
pip install -r requirements.txt
export GITHUB_TOKEN="$(gh auth token)"
export GITHUB_USERNAME=OptiLabResearch
python scripts/fetch_stars.py
python scripts/enrich_stars.py
python scripts/build_history.py
python scripts/build_site.py

cd site
npm ci
npm run dev
```

For a production build, use `npm run build`. Vite is configured for the Pages path `/github-stars-dashboard/`.

## Sync approved categories to GitHub Lists

In the dashboard, choose **Review list plan**, adjust or deselect assignments, then download the approved JSON plan. From this repository's directory, preview it first:

```bash
python scripts/sync_github_lists.py --plan /path/to/github-stars-lists-plan.json
```

After reviewing the preview, add `--apply` to create missing public lists and assign the selected public repositories:

```bash
python scripts/sync_github_lists.py --plan /path/to/github-stars-lists-plan.json --apply
```

The command uses the existing `gh auth` session. It checks that the plan is for the authenticated account, checks every repository is currently starred and public, backs up current list memberships locally, preserves existing memberships, and verifies the result. It never stars or unstars repositories and never deletes lists. Backups are stored under the ignored `list-sync-backups/` directory.

If GitHub reports that the CLI token lacks the required scope, refresh it with `gh auth refresh --hostname github.com --scopes user`, then rerun the preview.

## Upstream and license

This repository is adapted from [nsalvacao/starboard](https://github.com/nsalvacao/starboard). The upstream MIT license is retained in [LICENSE](LICENSE).
