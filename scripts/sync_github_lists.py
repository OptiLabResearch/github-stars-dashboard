"""Apply an approved dashboard category plan to the authenticated user's GitHub Lists.

The website only exports a JSON plan. This local command uses `gh auth` and does
not store credentials. Without --apply it reads GitHub and prints a dry run.
"""

from __future__ import annotations

import argparse
import json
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
REPO_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")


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
    payload = response.json()
    if payload.get("errors"):
        messages = "; ".join(error.get("message", "GraphQL error") for error in payload["errors"])
        raise SyncError(messages)
    if not payload.get("data"):
        raise SyncError("GitHub GraphQL returned no data.")
    return payload["data"]


def load_plan(path: Path) -> dict[str, set[str]]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SyncError(f"Cannot read plan {path}: {exc}") from exc

    if not isinstance(payload, dict) or payload.get("version") != 1 or not isinstance(payload.get("assignments"), list):
        raise SyncError("Plan must have version 1 and an assignments array.")

    assignments: dict[str, set[str]] = {}
    for row in payload["assignments"]:
        if not isinstance(row, dict):
            raise SyncError("Every assignment must be an object.")
        repo = row.get("repository")
        list_name = row.get("list")
        if not isinstance(repo, str) or not REPO_RE.fullmatch(repo):
            raise SyncError(f"Invalid repository name in plan: {repo!r}")
        if not isinstance(list_name, str) or not list_name.strip() or len(list_name) > 50:
            raise SyncError(f"Invalid list name for {repo}.")
        if any(ord(char) < 32 for char in list_name):
            raise SyncError(f"List name for {repo} contains control characters.")
        assignments.setdefault(repo, set()).add(list_name.strip())

    if not assignments:
        raise SyncError("The plan contains no assignments.")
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
            connection = data["node"]["items"]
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
    path = BACKUP_DIR / f"{username}-lists-{stamp}.json"
    payload = {
        "username": username,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "lists": lists,
        "memberships": {repo: sorted(names) for repo, names in sorted(memberships.items())},
    }
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    path.chmod(0o600)
    return path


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
    parser.add_argument("--plan", required=True, type=Path, help="JSON plan exported by the dashboard")
    parser.add_argument("--apply", action="store_true", help="Apply approved assignments; without this flag, only preview")
    args = parser.parse_args()

    try:
        assignments = load_plan(args.plan)
        session = requests.Session()
        session.headers.update({
            "Authorization": f"Bearer {get_token()}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        })

        username, stars = get_viewer_and_stars(session)
        plan_user = json.loads(args.plan.read_text(encoding="utf-8")).get("username")
        if plan_user and plan_user.casefold() != username.casefold():
            raise SyncError(f"Plan is for {plan_user}, but gh is authenticated as {username}.")

        lists, memberships = get_lists(session)
        list_by_name = {item["name"]: item for item in lists}
        new_lists, _ = validate_plan(assignments, stars, set(list_by_name))
        changes = build_changes(assignments, memberships)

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

        for name in sorted(new_lists):
            list_by_name[name] = create_list(session, name)

        repo_ids = {name: stars[name]["id"] for name in assignments}
        list_id_by_name = {name: item["id"] for name, item in list_by_name.items()}
        for repo, additions in sorted(changes.items()):
            current_names = memberships.get(repo, set())
            target_names = current_names | assignments[repo]
            target_ids = {list_id_by_name[name] for name in target_names}
            update_membership(session, repo_ids[repo], target_ids)

        verified_lists, verified_memberships = get_lists(session)
        verified_names = {item["name"] for item in verified_lists}
        for repo, names in assignments.items():
            if not names.issubset(verified_names) or not names.issubset(verified_memberships.get(repo, set())):
                raise SyncError(f"GitHub verification failed for {repo}.")
        print(f"Applied and verified {sum(len(names) for names in changes.values())} list assignments.")
        return 0
    except (SyncError, requests.RequestException, KeyError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
