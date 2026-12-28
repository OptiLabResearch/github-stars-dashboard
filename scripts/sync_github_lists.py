"""Apply an approved dashboard category plan to the authenticated user's GitHub Lists.

The website only exports a JSON plan. This local command uses `gh auth` and does
not store credentials. Without --apply it reads GitHub and prints a dry run.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).parent.parent
GRAPHQL_URL = "https://api.github.com/graphql"
BACKUP_DIR = ROOT / "list-sync-backups"
MAX_LISTS = 32
MAX_LIST_NAME_LENGTH = 32
REPO_RE = re.compile(r"^(?!\.{1,2}/)[A-Za-z0-9_.-]+/(?!\.{1,2}$)[A-Za-z0-9_.-]+$")


class SyncError(RuntimeError):
    """Raised when a plan cannot be safely applied."""


def get_token() -> str:
    result = subprocess.run(
        ["gh", "auth", "token", "--hostname", "github.com"],
        check=False,
        capture_output=True,
        text=True,
    )
    token = result.stdout.strip()
    if result.returncode != 0 or not token:
        raise SyncError("GitHub CLI is not authenticated. Run `gh auth login` first.")
    return token


def graphql(session: requests.Session, query: str, variables: dict | None = None) -> dict:
    response = session.post(
        GRAPHQL_URL,
        json={"query": query, "variables": variables or {}},
        timeout=30,
    )
    if not response.ok:
        raise SyncError(f"GitHub GraphQL returned HTTP {response.status_code}.")
    try:
        payload = response.json()
    except ValueError as exc:
        raise SyncError("GitHub GraphQL returned invalid JSON.") from exc
    if not isinstance(payload, dict):
        raise SyncError("GitHub GraphQL returned an unexpected payload.")
    if payload.get("errors"):
        messages = "; ".join(error.get("message", "GraphQL error") for error in payload["errors"])
        raise SyncError(messages)
    if not payload.get("data"):
        raise SyncError("GitHub GraphQL returned no data.")
    return payload["data"]


def load_plan_with_meta(path: Path) -> tuple[str | None, dict[str, set[str]]]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SyncError(f"Cannot read plan {path}: {exc}") from exc

    if not isinstance(payload, dict) or payload.get("version") != 1 or not isinstance(payload.get("assignments"), list):
        raise SyncError("Plan must have version 1 and an assignments array.")

    plan_user = payload.get("username")
    if plan_user is not None and (not isinstance(plan_user, str) or not plan_user.strip()):
        raise SyncError("Plan username must be a non-empty string.")

    assignments: dict[str, set[str]] = {}
    for row in payload["assignments"]:
        if not isinstance(row, dict):
            raise SyncError("Every assignment must be an object.")
        repo = row.get("repository")
        list_name = row.get("list")
        if not isinstance(repo, str) or not REPO_RE.fullmatch(repo):
            raise SyncError(f"Invalid repository name in plan: {repo!r}")
        if not isinstance(list_name, str):
            raise SyncError(f"Invalid list name for {repo}.")
        cleaned_name = list_name.strip()
        if not cleaned_name or len(cleaned_name) > MAX_LIST_NAME_LENGTH:
            raise SyncError(f"Invalid list name for {repo} (must be 1-{MAX_LIST_NAME_LENGTH} characters).")
        if any(ord(char) < 32 for char in cleaned_name):
            raise SyncError(f"List name for {repo} contains control characters.")
        assignments.setdefault(repo, set()).add(cleaned_name)

    if not assignments:
        raise SyncError("The plan contains no assignments.")
    return (plan_user.strip() if isinstance(plan_user, str) else None), assignments


def load_plan(path: Path) -> dict[str, set[str]]:
    _, assignments = load_plan_with_meta(path)
    return assignments


def get_viewer_and_stars(session: requests.Session) -> tuple[str, dict[str, dict]]:
    query = """
    query($cursor: String) {
      viewer { login }
      starred: viewer {
        starredRepositories(first: 100, after: $cursor) {
          nodes { id nameWithOwner isPrivate }
          pageInfo { hasNextPage endCursor }
        }
      }
    }
    """
    username = ""
    stars: dict[str, dict] = {}
    cursor = None
    while True:
        data = graphql(session, query, {"cursor": cursor})
        username = data["viewer"]["login"]
        connection = data["starred"]["starredRepositories"]
        for repo in connection["nodes"]:
            stars[repo["nameWithOwner"]] = repo
        page = connection["pageInfo"]
        if not page["hasNextPage"]:
            return username, stars
        cursor = page["endCursor"]


def get_lists(session: requests.Session) -> tuple[list[dict], dict[str, set[str]]]:
    query = """
    query($cursor: String) {
      viewer { lists(first: 100, after: $cursor) {
        nodes { id name isPrivate }
        pageInfo { hasNextPage endCursor }
      } }
    }
    """
    lists: list[dict] = []
    cursor = None
    while True:
        data = graphql(session, query, {"cursor": cursor})
        connection = data["viewer"]["lists"]
        lists.extend(connection["nodes"])
        page = connection["pageInfo"]
        if not page["hasNextPage"]:
            break
        cursor = page["endCursor"]

    items_query = """
    query($listId: ID!, $cursor: String) {
      node(id: $listId) {
        ... on UserList {
          items(first: 100, after: $cursor) {
            nodes { ... on Repository { nameWithOwner } }
            pageInfo { hasNextPage endCursor }
          }
        }
      }
    }
    """
    memberships: dict[str, set[str]] = {}
    for user_list in lists:
        cursor = None
        while True:
            data = graphql(session, items_query, {"listId": user_list["id"], "cursor": cursor})
            node = data.get("node")
            if not node or "items" not in node:
                break
            connection = node["items"]
            for repo in connection["nodes"]:
                if repo:
                    memberships.setdefault(repo["nameWithOwner"], set()).add(user_list["name"])
            page = connection["pageInfo"]
            if not page["hasNextPage"]:
                break
            cursor = page["endCursor"]
    return lists, memberships


def validate_plan(
    assignments: dict[str, set[str]],
    stars: dict[str, dict],
    list_names: set[str],
) -> tuple[set[str], dict[str, set[str]]]:
    missing_repos = sorted(repo for repo in assignments if repo not in stars)
    if missing_repos:
        raise SyncError("These repositories are not currently starred by the authenticated account: " + ", ".join(missing_repos))

    private_repos = sorted(repo for repo in assignments if stars[repo].get("isPrivate"))
    if private_repos:
        raise SyncError("Only public repositories can be added from this public plan: " + ", ".join(private_repos))

    new_lists = {name for names in assignments.values() for name in names if name not in list_names}
    if len(list_names) + len(new_lists) > MAX_LISTS:
        raise SyncError(f"The plan would exceed GitHub's {MAX_LISTS}-list limit.")

    return new_lists, assignments


def build_changes(
    assignments: dict[str, set[str]], memberships: dict[str, set[str]]
) -> dict[str, set[str]]:
    return {
        repo: sorted_names - memberships.get(repo, set())
        for repo, sorted_names in assignments.items()
        if sorted_names - memberships.get(repo, set())
    }


def save_backup(username: str, lists: list[dict], memberships: dict[str, set[str]]) -> Path:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    safe_user = re.sub(r"[^A-Za-z0-9_.-]", "_", username) or "user"
    path = BACKUP_DIR / f"{safe_user}-lists-{stamp}.json"
    payload = {
        "username": username,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "lists": lists,
        "memberships": {repo: sorted(names) for repo, names in sorted(memberships.items())},
    }
    encoded = (json.dumps(payload, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(encoded)
    except Exception:
        raise
    return path


def load_backup(path: Path) -> tuple[str, dict[str, set[str]]]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SyncError(f"Cannot read backup {path}: {exc}") from exc
    if not isinstance(payload, dict) or not isinstance(payload.get("memberships"), dict):
        raise SyncError("Backup file is invalid.")
    backup_user = payload.get("username")
    if not isinstance(backup_user, str) or not backup_user.strip():
        raise SyncError("Backup file is missing a valid username.")
    memberships = {
        repo: set(names)
        for repo, names in payload["memberships"].items()
        if isinstance(repo, str) and isinstance(names, list)
    }
    return backup_user.strip(), memberships


def create_list(session: requests.Session, name: str) -> dict:
    mutation = """
    mutation($name: String!) {
      createUserList(input: {name: $name, isPrivate: false}) { list { id name isPrivate } }
    }
    """
    return graphql(session, mutation, {"name": name})["createUserList"]["list"]


def update_membership(session: requests.Session, repo_id: str, list_ids: set[str]) -> None:
    mutation = """
    mutation($itemId: ID!, $listIds: [ID!]!) {
      updateUserListsForItem(input: {itemId: $itemId, listIds: $listIds}) { item { __typename } }
    }
    """
    graphql(session, mutation, {"itemId": repo_id, "listIds": sorted(list_ids)})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--plan", type=Path, help="JSON plan exported by the dashboard")
    group.add_argument("--restore", type=Path, help="Restore list memberships from a local backup file")
    parser.add_argument("--apply", action="store_true", help="Apply changes; without this flag, only preview")
    args = parser.parse_args()

    try:
        session = requests.Session()
        session.headers.update({
            "Authorization": f"Bearer {get_token()}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        })

        username, stars = get_viewer_and_stars(session)
        lists, memberships = get_lists(session)
        list_by_name = {item["name"]: item for item in lists}

        if args.restore:
            backup_user, target_memberships = load_backup(args.restore)
            if backup_user.casefold() != username.casefold():
                raise SyncError(f"Backup is for {backup_user}, but gh is authenticated as {username}.")
            all_repos = sorted(set(target_memberships) | set(memberships))
            diff = {
                repo: sorted(target_memberships.get(repo, set()))
                for repo in all_repos
                if target_memberships.get(repo, set()) != memberships.get(repo, set()) and repo in stars
            }
            print(f"GitHub account: {username}")
            print(f"Repositories to restore: {len(diff)}")
            if not diff:
                print("Memberships already match backup.")
                return 0
            for repo, names in diff.items():
                print(f"  {repo}: {', '.join(names) if names else '(none)'}")
            if not args.apply:
                print("\nDry run only. Rerun with --apply to restore these memberships.")
                return 0
            list_id_by_name = {name: item["id"] for name, item in list_by_name.items()}
            for repo, names in diff.items():
                missing_lists = [name for name in names if name not in list_id_by_name]
                if missing_lists:
                    raise SyncError(f"Cannot restore {repo}; missing GitHub lists: {', '.join(missing_lists)}")
                update_membership(session, stars[repo]["id"], {list_id_by_name[name] for name in names})
            print(f"Restored memberships for {len(diff)} repositories.")
            return 0

        plan_user, assignments = load_plan_with_meta(args.plan)
        if not plan_user:
            raise SyncError("Plan must include a non-empty 'username' matching the authenticated account.")
        if plan_user.casefold() != username.casefold():
            raise SyncError(f"Plan is for {plan_user}, but gh is authenticated as {username}.")

        new_lists, _ = validate_plan(assignments, stars, set(list_by_name))
        changes = build_changes(assignments, memberships)

        existing_private_targets = sorted({
            name
            for names in assignments.values()
            for name in names
            if name in list_by_name and list_by_name[name].get("isPrivate")
        })
        if existing_private_targets:
            print(
                "WARNING: These target lists already exist and are PRIVATE: "
                + ", ".join(existing_private_targets),
                file=sys.stderr,
            )

        print(f"GitHub account: {username}")
        print(f"Repositories in plan: {len(assignments)}")
        print(f"New lists to create: {', '.join(sorted(new_lists)) if new_lists else 'none'}")
        if not changes:
            print("No list changes are needed.")
            return 0
        print("Assignments to add:")
        for repo, names in sorted(changes.items()):
            print(f"  {repo}: {', '.join(sorted(names))}")

        if not args.apply:
            print("\nDry run only. Review this preview, then rerun with --apply to make these changes.")
            return 0

        backup_path = save_backup(username, lists, memberships)
        print(f"Saved current list memberships to {backup_path}")

        applied_repos: list[str] = []
        try:
            for name in sorted(new_lists):
                list_by_name[name] = create_list(session, name)

            repo_ids = {name: stars[name]["id"] for name in assignments}
            list_id_by_name = {name: item["id"] for name, item in list_by_name.items()}
            for repo, _additions in sorted(changes.items()):
                current_names = memberships.get(repo, set())
                target_names = current_names | assignments[repo]
                target_ids = {list_id_by_name[name] for name in target_names}
                update_membership(session, repo_ids[repo], target_ids)
                applied_repos.append(repo)
        except Exception as exc:
            print(
                f"ERROR after updating {len(applied_repos)} repos (backup saved at {backup_path}). "
                f"To revert, run: python scripts/sync_github_lists.py --restore {backup_path} --apply",
                file=sys.stderr,
            )
            raise SyncError(str(exc)) from exc

        verified_lists, verified_memberships = get_lists(session)
        verified_names = {item["name"] for item in verified_lists}
        for repo, names in assignments.items():
            if not names.issubset(verified_names) or not names.issubset(verified_memberships.get(repo, set())):
                raise SyncError(f"GitHub verification failed for {repo}. Backup: {backup_path}")
        print(f"Applied and verified {sum(len(names) for names in changes.values())} list assignments.")
        return 0
    except (SyncError, requests.RequestException, KeyError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
