#!/usr/bin/env python3
"""Count how often the owner has repeated each correction, using ONLY the owner's own messages.

Input: Claude or ChatGPT data export (conversations.json) and/or Claude Code transcripts (*.jsonl).
Output: lessons-private/report.md (quotes; git-ignored, never publish).
--apply writes counts only into lessons/graph.json.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CORRECTION = re.compile(r"\b(you (didn'?t|did not|forgot|missed|failed|haven'?t|should|need to)|why (didn'?t|haven'?t|not)|i (told|asked) you|again\b|don'?t |do not |never |always |make sure|stop |instead|not good enough|lazy|be more|still (not|hasn'?t))", re.I)

def text_of(content):
    if isinstance(content, str):
        return content
    return " ".join(b.get("text", "") for b in content or [] if isinstance(b, dict) and b.get("type") == "text")

def owner_messages(path):
    if path.suffix == ".jsonl":  # Claude Code
        for line in path.read_text(encoding="utf-8").splitlines():
            d = json.loads(line) if line.strip() else {}
            if d.get("type") == "user" and not d.get("isMeta") and not d.get("isSidechain"):
                yield text_of(d.get("message", {}).get("content"))
        return
    for convo in json.loads(path.read_text(encoding="utf-8")):
        for m in convo.get("chat_messages", []):  # Claude export
            if m.get("sender") == "human":
                yield m.get("text") or text_of(m.get("content"))
        for node in convo.get("mapping", {}).values():  # ChatGPT export
            m = node.get("message") or {}
            if m.get("author", {}).get("role") == "user":
                yield " ".join(p for p in m.get("content", {}).get("parts", []) if isinstance(p, str))

def mine(paths, rules):
    counts, quotes, unmatched, seen = {r["id"]: 0 for r in rules}, {r["id"]: [] for r in rules}, [], set()
    for path in paths:
        for msg in owner_messages(path):
            # drop quoted lines: other people's replies pasted in are not the owner's words
            msg = " ".join(l for l in msg.splitlines() if not l.lstrip().startswith(">"))
            for s in re.split(r"(?<=[.!?])\s+", msg):
                key = s.lower().strip()
                if not (12 <= len(s) <= 600 and CORRECTION.search(s)) or key in seen:
                    continue
                seen.add(key)
                words = set(re.findall(r"[a-z_]+", key))
                score, rid = max((len(words & set(r["keywords"])), r["id"]) for r in rules)
                if score:
                    counts[rid] += 1
                    quotes[rid].append(s.strip())
                else:
                    unmatched.append(s.strip())
    return counts, quotes, unmatched

def main(argv):
    paths = [Path(a) for a in argv if not a.startswith("--")]
    if not paths:
        sys.exit(__doc__)
    gpath = ROOT / "lessons/graph.json"
    g = json.loads(gpath.read_text(encoding="utf-8"))
    counts, quotes, unmatched = mine(paths, g["rules"])
    out = ["# Private correction report (do not publish)"]
    for rid in sorted(counts, key=counts.get, reverse=True):
        out += ["", f"## {rid}: {counts[rid]}", *("- " + q for q in quotes[rid][:20])]
    out += ["", f"## Unmatched (candidate new rules): {len(unmatched)}", *("- " + q for q in unmatched)]
    (ROOT / "lessons-private").mkdir(exist_ok=True)
    (ROOT / "lessons-private/report.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    if "--apply" in argv:
        for r in g["rules"]:
            r["times_seen"] = counts[r["id"]]  # rerun with the full history: counts are replaced, not added
        gpath.write_text(json.dumps(g, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{sum(counts.values())} matched, {len(unmatched)} unmatched; see lessons-private/report.md")

if __name__ == "__main__":
    main(sys.argv[1:])
