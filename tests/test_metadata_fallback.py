"""Tests for the no-secret public-metadata enrichment fallback."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))

from enrich_stars import apply_metadata_fallback, fallback_category, fallback_summary, needs_enrichment


TAXONOMY = [
    "AI/ML", "DevOps/Infra", "Web/Frontend", "Backend/API", "Data/Analytics",
    "Security", "CLI/Tooling", "Language/Framework", "Learning/Docs", "Game/Graphics",
    "Mobile", "Other",
]


def test_ai_category_uses_metadata_keywords():
    repo = {"full_name": "org/agent-kit", "description": "Toolkit for building AI agents", "topics": [], "language": "Python"}
    assert fallback_category(repo, TAXONOMY) == "AI/ML"


def test_category_does_not_match_ai_inside_another_word():
    repo = {"full_name": "org/paid-manager", "description": "A small personal finance app", "topics": [], "language": None}
    assert fallback_category(repo, TAXONOMY) == "Other"


def test_language_is_a_fallback_when_no_functional_category_matches():
    repo = {"full_name": "org/small-project", "description": "A small helper", "topics": [], "language": "Rust"}
    assert fallback_category(repo, TAXONOMY) == "Language/Framework"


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
    assert result["llm_category"] == "CLI/Tooling"
    assert result["llm_summary"] == "A CLI tool"
    assert result["llm_status"] == "fallback"
