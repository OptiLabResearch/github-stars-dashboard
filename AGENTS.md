# AGENTS.md

Fast-reference guide for AI agents working in `github-stars-dashboard`.

## Purpose & Owner Context
- Personal GitHub Stars dashboard for **OptiLabResearch**, deployed on GitHub Pages at `https://optilabresearch.github.io/github-stars-dashboard/`.
- Adapted from upstream `nsalvacao/starboard` (MIT).
- **Target audience:** a **non-developer** who organizes starred repos by *what they do* (everyday categories & plain-English summaries), **not** by programming language or raw GitHub topics. Keep UI copy jargon-free and avoid reintroducing language/topic filter clutter.

## Repository Map
| Path | Purpose |
| --- | --- |
| `config.json` | Single source of truth for GitHub username, heuristics (`recent_star_days`, `recent_activity_days`, `watch_activity_days`, `stale_days`), model chain, `llm_category_taxonomy`, discovery limit, and topic synonyms. |
| `prompts/enrich.txt` | Prompt template for GitHub Models enrichment (`{name}`, `{description}`, `{language}`, `{topics}`, `{readme_excerpt}`, `{taxonomy}`). |
| `scripts/fetch_stars.py` | Fetches public stars via `/users/{username}/starred`, enforces `visibility == "public"`, caches `readme_excerpt` and `community_health`, computes `content_hash()` (including taxonomy & `FALLBACK_RULE_VERSION`), and applies Watch/Cleanup heuristics. |
| `scripts/enrich_stars.py` | Enriches via GitHub Models when `GH_MODELS_PAT` is set; otherwise runs deterministic local fallback (`fallback_category`, `fallback_summary`). Uses `clean_readme_text()` to strip HTML/badges/markdown links. |
| `scripts/build_history.py` | Appends daily public snapshot to `data/history.json` & `site/public/data/history.json`. Raises on corrupted JSON (never wipes history) and prunes beyond `DEFAULT_MAX_HISTORY_DAYS` (365). |
| `scripts/discover_similar.py` | Builds unstarred suggestions into `data/discoveries.json` & `site/public/data/discoveries.json` from topics + cleaned summary keywords. Filters out non-public sources and suggestions. |
| `scripts/build_site.py` | Privacy gate: refuses to publish if any repo lacks `visibility`, then writes only `visibility == "public"` records from `data/stars.json` to `site/public/data/stars.json`. |
| `scripts/sync_github_lists.py` | Local CLI (`gh auth`) to preview/apply exported GitHub List plans (`--plan`, `--apply`) or revert from backup (`--restore`). Enforces 32-char list names, public-only starred repos, exact `username` match, and `0o600` backups in ignored `list-sync-backups/`. |
| `data/` | Canonical pipeline JSON (`stars.json`, `history.json`, `discoveries.json`). |
| `site/public/data/` | Privacy-filtered published copies served at runtime by the static SPA. |
| `site/src/` | React 19 + TypeScript + Vite 8 + Tailwind v4 frontend (Zustand store persisted to `localStorage`, native History API URL sync via `useUrlSync`, `@tanstack/react-virtual`, lazy-loaded Recharts analytics). |
| `.github/workflows/refresh.yml` | Daily (04:00 UTC), push (ignoring `**.md` / `LICENSE`), and manual workflow. Runs `pytest`, fetches, enriches, builds history, commits/rebases/pushes *before* building & deploying Pages. |
| `.github/workflows/discover.yml` | Weekly (Mon 05:00 UTC) and manual workflow. Rebuilds `discoveries.json`, commits/rebases/pushes, builds & deploys Pages. Shares `concurrency: stars-dashboard-pipeline` with `refresh.yml`. |
| `tests/` | Python pytest suite covering all pipeline scripts and privacy gates. |

## Commands
### Python pipeline & tests
```bash
pip install -r requirements.txt
pytest -q                                  # or: uvx pytest -q
python scripts/fetch_stars.py              # requires GITHUB_TOKEN & GITHUB_USERNAME
python scripts/enrich_stars.py             # optional GH_MODELS_PAT (otherwise local fallback)
python scripts/build_history.py
python scripts/build_site.py
python scripts/discover_similar.py         # requires GITHUB_TOKEN
python scripts/sync_github_lists.py --plan FILE          # dry run
python scripts/sync_github_lists.py --plan FILE --apply  # apply with backup
python scripts/sync_github_lists.py --restore BACKUP --apply
```

### Frontend (`site/`)
```bash
cd site
npm ci
npm run dev
npx tsc --noEmit -p tsconfig.app.json
npm run lint
npm run test:run
npm run build
```

## Critical Invariants & Gotchas
1. **Privacy first:** Never bypass `visibility == "public"` checks in `fetch_stars.py`, `build_site.py`, `build_history.py`, or `discover_similar.py`. Never commit tokens, `.env`, or `list-sync-backups/`.
2. **External URL safety & CSV safety:** Wrap external links with `safeHttpsUrl()` from `site/src/lib/utils.ts`. Use `csvEscapeCell()` for CSV export so spreadsheet formula prefixes are neutralized.
3. **Tailwind v4 dark mode:** Keep `@custom-variant dark (&:where(.dark, .dark *));` in `site/src/index.css`. Without it, `dark:*` utilities ignore the app's theme toggle and follow OS `prefers-color-scheme`.
4. **No `react-router-dom`:** URL query sync (`nav`, `q`, `categories`, `sort`) lives in `site/src/hooks/useUrlSync.ts` using native `window.history.replaceState` + `popstate`. Keep it dependency-free.
5. **Virtualization needs bounded height:** `RepoTable` uses `useVirtualizer` inside a bounded scroll container (`h-[calc(100vh-20rem)] min-h-[24rem]`) on `md+` and renders a card list on `< md`. Do not remove the bounded height or virtualization silently renders all rows at once.
6. **Cache invalidation on taxonomy/fallback changes:** When editing `config.json`'s `llm_category_taxonomy` or `scripts/enrich_stars.py`'s fallback rules, bump `FALLBACK_RULE_VERSION` in **both** `scripts/enrich_stars.py` and `scripts/fetch_stars.py`.
7. **Bundle size discipline:** Keep `AnalyticsWorkspace` (Recharts), `DiscoverEngine`, and `RepoDetailModal` lazy-loaded in `MainWorkspace.tsx`.
8. **CI ordering & concurrency:** Both workflows share `concurrency.group: stars-dashboard-pipeline`. Always commit/rebase/push data *before* building `site/dist/` for Pages deployment so the deployed artifact matches `main`.
9. **Local browser state:** User category overrides, personal notes, theme, and dismissed Discover suggestions live in `localStorage` under `github-stars-dashboard-storage` (`site/src/store/useStore.ts`). `ListSyncPlanButton`, `FilterPills`, `ExportButton`, and `getVisibleRepos` all read effective categories via `getEffectiveCategory()`.
10. **GitHub List limits:** Max **32** lists per account, max **32** characters per list name. `sync_github_lists.py` enforces both.
11. **Do not commit generated junk:** Verify `git status` and run both `pytest -q` and `site/` checks before finishing changes. If you modify `data/stars.json`, always run `python scripts/build_site.py` to keep `site/public/data/stars.json` in sync.

## Known Technical Context
- `enrich_extended_metadata()` in `scripts/fetch_stars.py` is intentionally unused in the daily job (tested in `tests/test_phase1_enrichment.py`). `enrich_dashboard_metadata()` only fetches `readme_excerpt` and `community_health` to keep API calls fast.
- `calculatePortfolioHealthScore()` in `site/src/lib/analytics.ts` adapts automatically whether extended fields are populated or not, and gives fallback summaries 70% credit vs. 100% for AI-generated summaries.
- `bucketCounts()` automatically renames the remainder bucket to `"All other categories"` if a real category is already named `"Other"`.
- See `CHANGELOG.md` for recent changes and `ROADMAP.md` for planned work.
