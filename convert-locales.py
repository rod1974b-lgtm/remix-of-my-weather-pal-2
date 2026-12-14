#!/usr/bin/env python3
import json
import os
import sys

LOCALES_DIR = os.path.join(os.path.dirname(__file__), 'src', 'locales')
LOCALES = ['en', 'th', 'es', 'ja', 'zh', 'hi', 'fr', 'de', 'pt', 'ru', 'ar', 'ko', 'id', 'vi']

def escape_string(s):
    """Escape string for TypeScript single-quoted template literal"""
    return s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n').replace('\r', '\\r').replace('\t', '\\t').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')

def format_value(key, value, indent=2):
    spaces = ' ' * indent
    if isinstance(value, str):
        return f"{spaces}{key}: '{escape_string(value)}',"
    elif isinstance(value, dict):
        entries = [format_value(k, v, indent + 2) for k, v in value.items()]
        return f"{spaces}{key}: {{\n" + '\n'.join(entries) + f"\n{spaces}}},"
    else:
        return f"{spaces}{key}: {json.dumps(value)},"

def convert_json_to_ts(json_content, locale):
    obj = json.loads(json_content)
    entries = [format_value(k, v) for k, v in obj.items()]
    return f"""/**
 * {locale.upper()} translations for My Weather Pal
 * Auto-generated from JSON - DO NOT EDIT MANUALLY
 */
export default {{
{chr(10).join(entries)}
}} as const;"""

def convert_all():
    print("Converting locale files to TypeScript modules...\n")

    for locale in LOCALES:
        json_path = os.path.join(LOCALES_DIR, f'{locale}.json')
        ts_path = os.path.join(LOCALES_DIR, f'{locale}.ts')

        if not os.path.exists(json_path):
            print(f"⚠️  {locale}.json not found, skipping")
            continue

        with open(json_path, 'r', encoding='utf-8') as f:
            json_content = f.read()

        ts_content = convert_json_to_ts(json_content, locale)

        with open(ts_path, 'w', encoding='utf-8') as f:
            f.write(ts_content)

        print(f"✅ Converted {locale}.json → {locale}.ts")

    print("\n✨ All locale files converted!")
    print("You can now delete the .json files if desired.")

if __name__ == '__main__':
    convert_all()