# Roadmap

Prioritized improvements for `github-stars-dashboard`. Completed items are tracked in `CHANGELOG.md`.

## Next Up (High Value)
- **Enable `GH_MODELS_PAT` secret (Models: Read):** Unlocks plain-English AI summaries, accurate everyday categorization, and `llm_watch_note` highlights instead of metadata fallbacks.
- **Pin GitHub Actions to commit SHAs:** Replace floating `@v6`/`@v5`/`@v4` tags in `.github/workflows/*.yml` with immutable SHAs and enable Dependabot updates for Actions, npm, and pip.
- **Split CI fetch/commit from Pages deploy:** Run `pip install` + `fetch`/`enrich` in one job and build/deploy Pages in a separate least-privilege job so third-party `npm ci` never runs with `contents: write`.
- **Export / import local overrides:** Allow backing up and transferring browser-saved personal notes, manual category overrides, and dismissed Discover suggestions as a single JSON file.

## Medium Term
- **Smarter Discover relevance (non-developer focus):** Match projects primarily by everyday category + cleaned summary keywords rather than raw GitHub topics; add category filtering inside the Discover tab and plain-English explanations of why each project matched.
- **Saved views & quick filters:** Let users bookmark favorite filter/sort presets (e.g., "Active AI Tools", "Recently Starred Apps") in `localStorage`.
- **One-click GitHub List workflow polish:** Offer a guided in-app checklist (or optional `workflow_dispatch` sync using a dedicated user-controlled token outside Pages) for applying approved GitHub List plans without touching a terminal.
- **Mobile virtualization & card actions:** Add lazy windowing/pagination to the mobile card list once starred count passes ~500 repos, plus swipe/quick-open GitHub actions.

## Scale & Quality
- **Lazy detail payload:** If `stars.json` exceeds ~500–1,000 repos, split `readme_excerpt` and `community_health` into a separate lazy-loaded JSON fetched only when opening `RepoDetailModal`.
- **Compact history format:** Switch `history.json` to delta snapshots or columnar JSON if the 365-day rolling file exceeds ~5 MB in Git.
- **Resolve remaining transitive dev-only npm advisories** (if any remain after `npm audit fix`) as upstream packages release patches.
- **Automated Playwright smoke tests:** Verify desktop (1280px), laptop (1024px), and mobile (375px) layouts, dark/light contrast, modal focus traps, and keyboard shortcuts in CI.
- **Decide fate of `enrich_extended_metadata()`:** Either remove it if license/release/contributor counts aren't wanted, or opt-in fetch those fields for Watch candidates only.
