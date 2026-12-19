#!/usr/bin/env python3
"""
Remove duplicate keys from the locale .ts modules, both trees.

Why this exists: apply_i18n_additions_2026_12_18.py inserts new keys right after
`export default {`. Running it twice (once before the Settings work, once after
adding adfree_status_title to the table) stacked a second block on top of the
first, so nine keys appeared twice in all 28 locale modules. In an object literal
the LAST key wins, so the app behaviour was already correct - but a duplicated key
is a trap for the next editor (they fix one copy and the other overrides it), and
it inflates any key count taken from the file.

Repair rule, applied conservatively:
  - Keep the FIRST occurrence, delete the later one.
  - Refuse to touch anything unless both occurrences hold byte-identical values.
  - Refuse to touch a key whose entry spans multiple lines (prettier-wrapped long
    strings, or the nested postcard.styles object) - those need a human.
  - Assert afterwards that the key SET is unchanged, only the count dropped.

Run:  python3 -I dedupe_locale_ts.py [--check] <repo_root>
"""
import re
import sys
from pathlib import Path

LANGS = ["en", "th", "es", "ja", "zh", "hi", "fr", "de", "pt", "ru", "ar", "ko", "id", "vi"]
TREES = ["", "Fixed/my-weather-pal-2-main"]
ENTRY = re.compile(r"^  ([a-z0-9_]+): (.*?),$")


def entries(lines):
    """Return {key: [(line_index, value_text)]} for single-line entries only."""
    found = {}
    for i, line in enumerate(lines):
        m = ENTRY.match(line)
        if m:
            found.setdefault(m.group(1), []).append((i, m.group(2)))
    return found


def fix(path: Path, check_only: bool) -> int:
    text = path.read_text(encoding="utf-8")
    lines = text.split("\n")
    found = entries(lines)

    dupes = {k: v for k, v in found.items() if len(v) > 1}
    if not dupes:
        return 0

    # Multi-line entries: ENTRY only matches a complete `key: value,` on one line,
    # so a wrapped or nested entry shows up with fewer matches than real occurrences.
    # Count raw `key:` hits to catch that and refuse rather than half-clean.
    for key, hits in dupes.items():
        raw = sum(1 for line in lines if line.startswith(f"  {key}:"))
        if raw != len(hits):
            print(f"REFUSE {path}: {key} has {raw} raw hits but {len(hits)} single-line entries")
            return -1
        values = {v for _, v in hits}
        if len(values) != 1:
            print(f"REFUSE {path}: {key} duplicates disagree: {sorted(values)}")
            return -1

    drop = {i for key, hits in dupes.items() for i, _ in hits[1:]}
    kept = [line for i, line in enumerate(lines) if i not in drop]

    if not check_only:
        path.write_text("\n".join(kept), encoding="utf-8")

    before = set(found)
    after = set(entries(kept))
    if before != after:
        print(f"ABORT {path}: key set changed ({before ^ after})")
        return -1
    return len(drop)


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    check_only = "--check" in sys.argv
    if not args:
        sys.exit("usage: dedupe_locale_ts.py [--check] <repo_root>")
    root = Path(args[0]).resolve()
    total, failures = 0, 0
    for tree in TREES:
        base = root / tree / "src" / "locales"
        for lang in LANGS:
            path = base / f"{lang}.ts"
            if not path.is_file():
                continue
            n = fix(path, check_only)
            if n < 0:
                failures += 1
            elif n:
                total += n
                print(f"{'CHECK' if check_only else 'FIX  '} {tree or '.'}/{lang}.ts removed {n} duplicate entries")
    print(f"\n{'would remove' if check_only else 'removed'}: {total} duplicate entries; failures: {failures}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
