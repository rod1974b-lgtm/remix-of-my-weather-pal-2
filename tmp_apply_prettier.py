#!/usr/bin/env python3
"""Apply prettier breaks based on CI error output."""
import sys, re
from pathlib import Path

BASE = Path(sys.argv[1])

FIXES = {
    "src/lib/i18nExtra.ts": [233, 234, 236, 265, 266, 305, 308, 373, 375],
    "src/lib/i18nExtraPart2.ts": [461, 501, 514, 531],
    "src/lib/i18nExtraPart4.ts": [2091],
    "src/lib/i18nExtraPart5.ts": [51, 108],
    "src/lib/i18nExtraPart6.ts": [172, 186, 200, 204, 723, 742, 743, 757, 765, 766, 795, 804, 1493, 1570],
    "src/locales/hi.ts": [109, 123, 210, 256, 278, 290, 295],
    "src/locales/th.ts": [106, 182, 204, 250, 286, 350, 386, 392, 395, 401, 404, 458, 477, 486, 494, 506, 519],
}

SPECIAL_IF = {
    "src/lib/i18nExtraPart4.ts": {
        2091: 'alert_uv_desc: "{{city}} में यूवी सूचकांक {{uv}} तक पहुँच गया है। धूप से बचें और सनस्क्रीन लगाएं।",',
    },
}

def break_object_entry(lines, idx):
    m = re.match(r"^(\s*)([\w_]+):\s*(.*?)\s*,$", lines[idx])
    if not m:
        return False, "no-match"
    indent, key, value_part = m.group(1), m.group(2), m.group(3).strip()
    if not (value_part.startswith('"') or value_part.startswith("'")):
        return False, "not-string"
    rest = value_part.rstrip(",")
    lines[idx] = f"{indent}{key}:"
    lines.insert(idx + 1, f"{indent}  {rest},")
    return True, "ok"

def break_if_condition(lines, idx, old_text):
    line = lines[idx]
    if old_text not in line:
        return False, "old-text-not-found"
    m = re.match(r"^(\s*)if\s*\((.*)\)\s*$", line)
    if not m:
        return False, "no-if-match"
    indent = m.group(1)
    parts = [p.strip() for p in old_text.split("||")]
    new_lines = [
        f"{m.group(1)}{' ' if len(parts[0].split()) > 1 else ''}{parts[0]} ||",
        f"{m.group(1)}    {parts[1]} ||",
        f"{m.group(1)}    {parts[2]}",
        f"{m.group(1)}) {{",
    ]
    lines[idx:idx+1] = new_lines
    return True, "ok"

def process_file(filepath, line_numbers):
    path = BASE / filepath
    if not path.exists():
        print(f"SKIP (not found): {filepath}")
        return 0
    lines = path.read_text(encoding="utf-8").split("\n")
    applied = 0
    for ln in sorted(line_numbers, reverse=True):
        idx = ln - 1
        if idx >= len(lines):
            print(f"WARN: {filepath}:{ln} out of range")
            continue
        ok, why = break_object_entry(lines, idx)
        if ok:
            applied += 1
            print(f"  OK {filepath}:{ln}")
        else:
            print(f"  FAIL {filepath}:{ln} -> {why} | {lines[idx][:70]}")
    if filepath in SPECIAL_IF:
        for ln, old_text in sorted(SPECIAL_IF[filepath].items(), reverse=True):
            idx = ln - 1
            if idx >= len(lines):
                print(f"  WARN: {filepath}:{ln} out of range")
                continue
            ok, why = break_if_condition(lines, idx, old_text)
            if ok:
                applied += 1
                print(f"  OK (if): {filepath}:{ln}")
            else:
                print(f"  FAIL (if): {filepath}:{ln} -> {why} | {lines[idx][:70]}")
    path.write_text("\n".join(lines), encoding="utf-8")
    return applied

def main():
    total = 0
    for filepath, line_numbers in FIXES.items():
        total += process_file(filepath, line_numbers)
    print(f"\nTotal: {total} fixes applied")

if __name__ == "__main__":
    main()