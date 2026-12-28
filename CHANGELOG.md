# Changelog

All notable changes to `github-stars-dashboard` are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed
- **Pipeline crash & resilience:** Fixed `TypeError` in `scripts/enrich_stars.py` when all models hit daily quota (`needs_enrichment` missing `has_model_token`), wrapped enrichment saves in `try/finally`, added HTTP-date/float parsing and a retry cap (`MAX_PER_MINUTE_RETRIES = 5`) for `429` responses, validated parsed JSON is a `dict` with string fields, and passed sanitized `readme_excerpt` into `build_prompt()`.
- **Fallback categorization & summary cleanup:** Added `FALLBACK_RULE_VERSION = 2` to `content_hash()` so taxonomy/rule updates invalidate cached entries automatically; stopped matching owner logins in `fallback_category()`; removed overly broad `"tracker"` matching under *Privacy & Security*; moved *Web Tools* before *System Utilities*; added `clean_readme_text()` to unwrap markdown links and drop badge-only lines (`[](https://...)`) in `fallback_summary()`.
- **Discover pipeline:** Added HTTP `429` handling, case-insensitive starred-repo exclusion, `matched_keywords` merging across queries, and placeholder/URL filtering in `extract_summary_keywords()`.
- **History safety:** `scripts/build_history.py` now raises `ValueError` on corrupted non-empty JSON instead of silently wiping all snapshots, and prunes history beyond 365 days.
- **GitHub Actions races:** Added shared `concurrency: stars-dashboard-pipeline` group and job timeouts to `refresh.yml` and `discover.yml`; moved `git pull --rebase`/`git push` *before* building `site/dist/` in `refresh.yml`; removed untouched `discoveries.json` from `refresh.yml`'s `git add`; added `pytest -q` to CI; ignored `**.md` and `LICENSE` on push triggers.
- **Python test suite:** Restored 9 silently unreachable tests in `tests/test_fetch_stars.py` that were nested inside `test_stars_url_uses_configured_public_user_endpoint()`, and added regression tests across `test_build_history.py`, `test_discover_similar.py`, `test_enrich_stars.py`, `test_metadata_fallback.py`, and `test_sync_github_lists.py`.
- **Dark mode badge bug:** Added `@custom-variant dark (&:where(.dark, .dark *));` in `site/src/index.css` so Tailwind v4 `dark:` utilities follow the app theme toggle instead of OS preference.
- **Table virtualization & mobile layout:** Bounded the `RepoTable` scroll container so `@tanstack/react-virtual` actually virtualizes rows; added a readable mobile card layout on `< md` and horizontal scroll protection on narrow desktops; fixed avatar fallback/sizing and header select-first-6 logic.
- **Security & dependencies:** Removed `react-router-dom` (replaced with native History API URL sync), ran `npm audit fix`, neutralized spreadsheet formula injection in CSV export, added `safeHttpsUrl()` external link validation, and hardened `scripts/sync_github_lists.py` (32-char list name limit, required `plan_user`, dot-segment repo validation, guarded JSON/node parsing, private-list warnings, atomic `0o600` backup creation, and `--restore`).
- **Analytics accuracy & chart polish:** Prevented double `"Other"` bars via `"All other categories"` fallback label; widened Y-axis to prevent truncation; adapted `calculatePortfolioHealthScore()` to real pipeline signals so scores aren't artificially depressed by unused optional fields; made trending repo names clickable.
- **UX, accessibility & jargon cleanup:** Renamed `"Compare Models"` to `"Compare Repos"`, added bottom padding for the Compare tray, made Compare remove buttons visible on touch/keyboard with `aria-label`, replaced `"Waiting for LLM enrichment..."` and `"AI/ML"` leftovers, added `aria-current`, `aria-sort`, `aria-expanded`, Escape/focus traps on `ListSyncPlanButton` and `CommandPalette`, semantic `<button>` row triggers, and cleaned `readme_excerpt` display.

### Added
- **Mobile search bar:** Expandable search input in `TopNavigationBar` for viewports `< 640px`, plus right-edge scroll cue on overflowing nav tabs.
- **Personal notes & manual category overrides:** Saved locally in `localStorage` from `RepoDetailModal`; respected by search, category filter, table badges, exports, analytics, and `ListSyncPlanButton`.
- **Discover dismiss controls:** Users can hide unwanted suggestions (persisted locally) and restore them anytime.
- **GitHub List backup restore:** `python scripts/sync_github_lists.py --restore BACKUP [--apply]`.
- **Code splitting:** Lazy-loaded `AnalyticsWorkspace` (Recharts), `DiscoverEngine`, and `RepoDetailModal` via `React.lazy()`.
- **Project documentation:** Added `AGENTS.md`, `CHANGELOG.md`, and `ROADMAP.md`; updated `README.md`.

### Removed
- Orphaned `language`, `topics`, and `status` filter state, unused `density` preference, `react-router-dom` dependency, unreachable non-public warning in `fetch_stars.py`, and unused Vite template assets (`hero.png`, `react.svg`, `vite.svg`, `icons.svg`).

## [0.2.0] - 2026-12-28 (`f27ebee`)
- Removed Topic Cloud and programming-language clutter from table, filters, analytics, and modal.
- Moved Category filter inline with action buttons; fixed table summary text overlap and top-nav wrapping.
- Switched to everyday plain-English categories (`AI Assistants`, `Desktop Apps`, `Phone Apps`, etc.).
- Tightened `Watch` heuristic (`watch_activity_days: 30`), handled `generated_at: null` in Discover, and scheduled weekly Discover workflow.

## [0.1.0] - 2026-12-19
- Initial fork/adaptation of `nsalvacao/starboard` for OptiLabResearch with public-only privacy filtering, GitHub List plan export/sync, analytics history snapshots, and daily GitHub Pages deployment.
