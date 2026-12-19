#!/usr/bin/env python3
"""
Apply the 2026-12-18 translation additions to both trees' locale files.

Why a script instead of hand-editing 28 files: nine new keys x 14 languages x
(.ts + .json) is 126 insertions, and the one thing that must not vary is the
placeholder spelling ({{date}}, {{days}} ...). The script refuses to write if a
placeholder is missing from a translation, and refuses to overwrite an existing
key with a different value - so a re-run is safe and a mistake is loud.

Run:  python3 -I apply_i18n_additions_2026_12_18.py <repo_root>
Add --check to report what WOULD change without changing anything.
"""
import json
import re
import sys
from pathlib import Path

TABLE = Path(__file__).resolve().parent / "i18n_additions_2026_12_18.json"
LANGS = ["en", "th", "es", "ja", "zh", "hi", "fr", "de", "pt", "ru", "ar", "ko", "id", "vi"]
TREES = ["", "Fixed/my-weather-pal-2-main"]

TS_KEY = re.compile(r"^\s{2}(?P<key>[a-z0-9_]+):\s")


def placeholders(value: str) -> set:
    return set(re.findall(r"\{\{[a-zA-Z0-9_.]+\}\}", value))


def load_table():
    raw = json.loads(TABLE.read_text(encoding="utf-8"))
    table = {k: v for k, v in raw.items() if not k.startswith("_")}
    missing = [l for l in LANGS if l not in table]
    if missing:
        sys.exit(f"FATAL: table has no entry for {missing}")
    for lang, keys in table.items():
        en_keys = set(table["en"])
        if set(keys) != en_keys:
            sys.exit(f"FATAL: {lang} key set differs from en ({set(keys) ^ en_keys})")
        for key, value in keys.items():
            if not isinstance(value, str) or not value.strip():
                sys.exit(f"FATAL: {lang}.{key} is not a non-empty string")
            if placeholders(value) != placeholders(table["en"][key]):
                sys.exit(
                    f"FATAL: {lang}.{key} placeholders "
                    f"{sorted(placeholders(value))} != en {sorted(placeholders(table['en'][key]))}"
                )
    return table


def apply_json(path: Path, keys: dict, check_only: bool) -> tuple:
    data = json.loads(path.read_text(encoding="utf-8"))
    added, conflicts = [], []
    for key, value in keys.items():
        if key in data:
            if data[key] != value:
                conflicts.append(f"{path.name}:{key} already set to {data[key]!r}")
            continue
        data[key] = value
        added.append(key)
    if added and not check_only:
        path.write_text(
            json.dumps(data, ensure_ascii=False, indent=2, sort_keys=False) + "\n",
            encoding="utf-8",
        )
    return added, conflicts


def apply_ts(path: Path, keys: dict, check_only: bool) -> tuple:
    text = path.read_text(encoding="utf-8")
    existing = set(m.group("key") for m in TS_KEY.finditer(text))
    added, conflicts = [], []
    blocks = []
    for key, value in sorted(keys.items()):
        if key in existing:
            m = re.search(rf"^\s{{2}}{key}:\s*(.*?),?$", text, re.M)
            current = m.group(1).rstrip(",") if m else None
            same = current is not None and (
                current == json.dumps(value, ensure_ascii=False)
                or current == json.dumps(value)
            )
            if not same:
                conflicts.append(f"{path.name}:{key} already set to {current!r}")
            continue
        blocks.append(f'  {key}: {json.dumps(value, ensure_ascii=False)},')
        added.append(key)
    if blocks and not check_only:
        marker = "export default {"
        at = text.index(marker) + len(marker)
        path.write_text(text[:at] + "\n" + "\n".join(blocks) + text[at:], encoding="utf-8")
    return added, conflicts


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    check_only = "--check" in sys.argv
    if not args:
        sys.exit("usage: apply_i18n_additions_2026_12_18.py [--check] <repo_root>")
    root = Path(args[0]).resolve()
    table = load_table()
    total_added, all_conflicts = 0, []
    for tree in TREES:
        base = root / tree / "src" / "locales"
        if not base.is_dir():
            print(f"SKIP missing tree {base}")
            continue
        for lang in LANGS:
            keys = table[lang]
            for path, fn in ((base / f"{lang}.json", apply_json), (base / f"{lang}.ts", apply_ts)):
                if not path.is_file():
                    print(f"SKIP missing {path}")
                    continue
                added, conflicts = fn(path, keys, check_only)
                total_added += len(added)
                all_conflicts.extend(conflicts)
                if added:
                    print(f"{'CHECK' if check_only else 'ADD '} {tree or '.'}/{lang}.{path.suffix[1:]} +{len(added)}")
        # en keeps its own English values; the other 13 must not fall back to en.
    print(f"\n{'would add' if check_only else 'added'}: {total_added} keys")
    if all_conflicts:
        print("CONFLICTS (nothing overwritten):")
        for c in all_conflicts:
            print("  " + c)
        sys.exit(1)


if __name__ == "__main__":
    main()
