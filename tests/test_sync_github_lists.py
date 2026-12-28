"""Tests for local GitHub List plan validation and preservation behavior."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))

from sync_github_lists import SyncError, build_changes, load_backup, load_plan, load_plan_with_meta, validate_plan


def test_load_plan_groups_duplicate_repo_assignments(tmp_path):
    path = tmp_path / "plan.json"
    path.write_text(json.dumps({
        "version": 1,
        "username": "OptiLabResearch",
        "assignments": [
            {"repository": "owner/repo", "list": "AI/ML"},
            {"repository": "owner/repo", "list": "CLI/Tooling"},
        ],
    }))

    assert load_plan(path) == {"owner/repo": {"AI/ML", "CLI/Tooling"}}


def test_plan_only_allows_currently_starred_public_repositories():
    stars = {"owner/repo": {"isPrivate": False}}
    new_lists, _ = validate_plan({"owner/repo": {"AI/ML"}}, stars, set())
    assert new_lists == {"AI/ML"}

    with pytest.raises(SyncError, match="not currently starred"):
        validate_plan({"owner/missing": {"AI/ML"}}, stars, set())

    with pytest.raises(SyncError, match="Only public"):
        validate_plan({"owner/private": {"AI/ML"}}, {"owner/private": {"isPrivate": True}}, set())


def test_plan_respects_github_list_limit():
    list_names = {f"List {index}" for index in range(32)}
    with pytest.raises(SyncError, match="32-list limit"):
        validate_plan({"owner/repo": {"New List"}}, {"owner/repo": {"isPrivate": False}}, list_names)


def test_membership_diff_preserves_existing_lists():
    assignments = {"owner/repo": {"AI/ML", "CLI/Tooling"}}
    memberships = {"owner/repo": {"AI Coding"}}
    assert build_changes(assignments, memberships) == {"owner/repo": {"AI/ML", "CLI/Tooling"}}
    assert build_changes(assignments, {"owner/repo": {"AI Coding", "AI/ML", "CLI/Tooling"}}) == {}


def test_load_plan_enforces_32_char_list_limit_and_validates_repo_names(tmp_path):
    too_long = tmp_path / "long.json"
    too_long.write_text(json.dumps({
        "version": 1,
        "username": "OptiLabResearch",
        "assignments": [{"repository": "owner/repo", "list": "x" * 33}],
    }))
    with pytest.raises(SyncError, match="1-32 characters"):
        load_plan_with_meta(too_long)

    dot_repo = tmp_path / "dot.json"
    dot_repo.write_text(json.dumps({
        "version": 1,
        "username": "OptiLabResearch",
        "assignments": [{"repository": "../repo", "list": "Apps"}],
    }))
    with pytest.raises(SyncError, match="Invalid repository name"):
        load_plan_with_meta(dot_repo)


def test_load_backup_round_trip(tmp_path):
    backup = tmp_path / "backup.json"
    backup.write_text(json.dumps({
        "username": "OptiLabResearch",
        "memberships": {"owner/repo": ["Desktop Apps", "Favorites"]},
    }))
    username, memberships = load_backup(backup)
    assert username == "OptiLabResearch"
    assert memberships == {"owner/repo": {"Desktop Apps", "Favorites"}}
