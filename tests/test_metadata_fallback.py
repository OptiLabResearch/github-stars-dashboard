"""Tests for the no-secret public-metadata enrichment fallback."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))

from enrich_stars import apply_metadata_fallback, fallback_category, fallback_summary, needs_enrichment


TAXONOMY = [
    "AI Assistants", "Desktop Apps", "Phone Apps", "Privacy & Security",
    "System Utilities", "Self-Hosted", "Web Tools", "Data & Research",
    "Media & Games", "Guides & Resources", "Other",
]


def test_ai_category_uses_metadata_keywords():
    repo = {"full_name": "org/agent-kit", "description": "Toolkit for building AI agents", "topics": [], "language": "Python"}
    assert fallback_category(repo, TAXONOMY) == "AI Assistants"


def test_category_does_not_match_ai_inside_another_word():
    repo = {"full_name": "org/paid-manager", "description": "A small personal finance app", "topics": [], "language": None}
    assert fallback_category(repo, TAXONOMY) == "Other"


def test_language_alone_does_not_force_a_developer_category():
    repo = {"full_name": "org/small-project", "description": "A small helper", "topics": [], "language": "Rust"}
    assert fallback_category(repo, TAXONOMY) == "Other"


def test_desktop_app_keywords_map_to_desktop_apps():
    repo = {"full_name": "org/variety", "description": "Wallpaper downloader and manager for Linux systems", "topics": ["linux"], "language": "Python"}
    assert fallback_category(repo, TAXONOMY) == "Desktop Apps"


def test_summary_prefers_repository_description_and_falls_back_to_readme():
    assert fallback_summary({"description": "  A useful project.  "}) == "A useful project."
    assert fallback_summary({"description": "", "readme_excerpt": "# Header\n\nA clear README introduction for a useful project."}) == "A clear README introduction for a useful project."


def test_fallback_is_cached_without_models_but_retried_when_models_are_enabled():
    repo = {"llm_status": "fallback"}
    assert needs_enrichment(repo, has_model_token=False) is False
    assert needs_enrichment(repo, has_model_token=True) is True


def test_metadata_fallback_populates_dashboard_fields():
    repo = {"full_name": "org/tool", "description": "A CLI tool", "topics": ["cli"], "language": "Go"}
    result = apply_metadata_fallback(repo, TAXONOMY)
    assert result["llm_category"] == "System Utilities"
    assert result["llm_summary"] == "A CLI tool"
    assert result["llm_status"] == "fallback"


def test_health_and_time_trackers_are_not_misclassified_as_privacy():
    nutrition = {"full_name": "org/openNutrition", "description": "Open-source food and body-weight tracker", "topics": []}
    activity = {"full_name": "org/activitywatch", "description": "Automated time tracker", "topics": []}
    assert fallback_category(nutrition, TAXONOMY) == "Data & Research"
    assert fallback_category(activity, TAXONOMY) == "Data & Research"


def test_fallback_summary_skips_badge_only_lines_and_unwraps_links():
    repo = {
        "description": "",
        "readme_excerpt": (
            "[![CI](https://img.shields.io/badge/ci-ok)](https://github.com/org/repo/actions/workflows/ci.yml)\n"
            "A collection of [Agent Skills](https://example.com/skills) for everyday automation tasks."
        ),
    }
    summary = fallback_summary(repo)
    assert "shields.io" not in summary
    assert "[Agent Skills]" not in summary
    assert "A collection of Agent Skills for everyday automation tasks." == summary
