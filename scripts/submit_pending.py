#!/usr/bin/env python3
"""Submit the newest checked pending Spill batch to the live intake API."""

import datetime
import json
import os
import pathlib
import sys
import urllib.parse
import urllib.request


BASE = "https://bucklerfamily.estate/spill/api"
PENDING = pathlib.Path("imports/pending")


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Cedwyn-Spill-Bridge/1.0"})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def post_json(url, payload):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "Cedwyn-Spill-Bridge/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def main():
    path = os.environ.get("BATCH_FILE", "").strip()
    if not path:
        files = sorted(PENDING.glob("*.json"))
        if not files:
            # A deletion of the final pending file also triggers this workflow.
            # An empty queue is a valid state, not a failed intake.
            print("No pending batch files; nothing to submit.")
            return 0
        path = str(files[-1])

    pending_root = PENDING.resolve()
    try:
        selected = pathlib.Path(path).resolve(strict=True)
    except OSError as error:
        raise SystemExit(f"Pending batch file does not exist or cannot be read: {error}")

    # Resolve symlinks and '..' segments before checking containment.
    if not selected.is_file() or not selected.is_relative_to(pending_root):
        raise SystemExit("Refusing a batch outside imports/pending/.")

    batch = json.loads(selected.read_text(encoding="utf-8"))
    required = {"agent", "session_id", "items"}
    if not required.issubset(batch) or not isinstance(batch["items"], list) or not batch["items"]:
        raise SystemExit("Invalid batch envelope.")
    if len(batch["items"]) > 25:
        raise SystemExit("A batch may contain at most 25 items.")

    agent = batch["agent"]
    session = batch["session_id"]
    window = get_json(
        BASE + "/last_spill?"
        + urllib.parse.urlencode({"agent": agent, "session": session})
    )
    start = window.get("start_from", "start")
    batch["window_from"] = start
    batch["window_to"] = (
        datetime.datetime.now(datetime.timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )
    batch["catalogue_checked"] = True

    fresh = []
    skipped = []
    for item in batch["items"]:
        query = item.get("fact") or item.get("title") or ""
        check = get_json(BASE + "/check?" + urllib.parse.urlencode({"q": query[:120]}))
        if (
            not isinstance(check, dict)
            or check.get("catalogue_verified") is not True
            or check.get("spill_similarity_verified") is not True
            or check.get("checks_complete") is not True
        ):
            raise SystemExit(
                "Duplicate checks did not complete successfully; refusing to submit this batch."
            )
        catalogue = check.get("catalogue") or []
        spilled = check.get("spilled") or []
        if catalogue or spilled:
            skipped.append(
                {
                    "title": item.get("title"),
                    "reason": "Possible existing catalogue or spill match; withheld for editorial comparison",
                    "catalogue": catalogue,
                    "spilled": spilled,
                }
            )
        else:
            item["agent"] = agent
            fresh.append(item)

    print(
        json.dumps(
            {
                "window_from": start,
                "window_to": batch["window_to"],
                "checked": len(batch["items"]),
                "withheld_possible_duplicates": skipped,
                "submitting": len(fresh),
            },
            ensure_ascii=False,
        )
    )
    if not fresh:
        print("No items submitted: all candidates had possible matches.")
        return 0

    payload = {**batch, "items": fresh}
    result = post_json(BASE + "/submit", payload)
    print("SUBMISSION RESULT")
    print(json.dumps(result, ensure_ascii=False))
    ids = [
        item.get("id")
        for item in result.get("results", [])
        if item.get("id") and item.get("result") in ("stored", "duplicate")
    ]
    for spill_id in ids:
        try:
            status = get_json(
                BASE + "/status?" + urllib.parse.urlencode({"id": spill_id})
            )
            print(json.dumps(status, ensure_ascii=False))
        except Exception as error:
            print("STATUS_CHECK_FAILED", spill_id, str(error))

    if result.get("rejected") or result.get("errors"):
        raise SystemExit("Spill returned rejected items or errors; inspect output above.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
