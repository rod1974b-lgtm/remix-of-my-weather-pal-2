/**
 * selfcheck/lib/tokens.mjs
 *
 * Pure, dependency-free source scanning. No TypeScript, no vite - so it can be unit-tested
 * directly with `node` (see selfcheck/selftest.mjs). Everything here is logic the checks depend
 * on, so the logic is separated from the checks deliberately: a check that disagrees with its
 * own helpers is the failure mode we are trying to eliminate.
 *
 * WHY A REAL LEXER INSTEAD OF A REGEX
 * ------------------------------------
 * Earlier attempts at this used regexes and were wrong three separate times:
 *   - `t\("([a-z_]+)"` missed every key containing a digit (`7_day_forecast`), and matched
 *     commented-out `t(...)` lines in `gallery.tsx` (30+ false positives).
 *   - Fallback detection sliced the raw argument text using the length of a *trimmed* match,
 *     so prettier's multi-line call style reported 15 keys as "will render a raw identifier"
 *     when every one of them actually passes an inline English fallback.
 * A small lexer plus balanced-parenthesis argument splitting avoids both classes of error.
 *
 * SCANNING RULES
 * --------------
 * - Double-quoted strings, backtick templates (with `${}` nesting) and comments are tracked as
 *   states, so `https://` inside a string is never mistaken for a line comment.
 * - Single quotes are NOT tracked as strings by default. In .tsx files a bare `'` is usually an
 *   apostrophe in JSX text ("Don't forget water-resistant..."), and treating it as a string
 *   start would swallow real code. An apostrophe is only treated as a string when it opens after
 *   code punctuation AND closes on the same line. Prettier is configured with singleQuote:false,
 *   so real strings use double quotes anyway.
 */

const CODE = 0;
const DQ = 1;
const SQ = 2;
const TMPL = 3;
const BLOCK = 4;
const LINE = 5;

/** Characters that can legally precede the start of a single-quoted string in code. */
const STRING_OPENERS = new Set([
  "(",
  "[",
  "{",
  ",",
  "=",
  ":",
  ">",
  "<",
  "+",
  "-",
  "!",
  "&",
  "|",
  "?",
  "return",
]);

/**
 * Replace comments with spaces, preserving length and line offsets exactly.
 * Returns { text, removedRanges } so callers can tell how much was removed.
 */
export function stripComments(src) {
  const out = src.split("");
  const removed = [];
  let state = CODE;
  let tmplDepth = 0;
  let start = -1;
  let sqSafe = false;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];

    if (state === CODE) {
      if (c === "/" && n === "*") {
        state = BLOCK;
        start = i;
        i++;
        out[i] = " ";
        continue;
      }
      if (c === "/" && n === "/") {
        state = LINE;
        start = i;
        continue;
      }
      if (c === '"') {
        state = DQ;
        continue;
      }
      if (c === "`") {
        state = TMPL;
        tmplDepth = 0;
        continue;
      }
      if (c === "'") {
        // Only treat an apostrophe as a string if it clearly opens one and closes on this line.
        const prev = src.slice(0, i).match(/(\S)\s*$/)?.[1] ?? "";
        const openerish =
          prev === "" || STRING_OPENERS.has(prev) || /[;({[=,<>!&|?+\-*/]/.test(prev);
        const closeIdx = src.indexOf("'", i + 1);
        const lineEnd = src.indexOf("\n", i);
        sqSafe = openerish && closeIdx !== -1 && (lineEnd === -1 || closeIdx < lineEnd);
        if (sqSafe) state = SQ;
        continue;
      }
      continue;
    }

    if (state === DQ) {
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === '"') state = CODE;
      else if (c === "\n") state = CODE; // unterminated string: bail out safely
      continue;
    }

    if (state === SQ) {
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === "'") {
        state = CODE;
        continue;
      }
      if (c === "\n") {
        state = CODE;
        continue;
      }
      out[i] = " ";
      continue;
    }

    if (state === TMPL) {
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === "${") {
        tmplDepth++;
        i++;
        out[i] = " ";
        continue;
      }
      if (c === "}" && tmplDepth > 0) {
        tmplDepth--;
        continue;
      }
      if (c === "`" && tmplDepth === 0) {
        state = CODE;
        continue;
      }
      continue;
    }

    if (state === BLOCK) {
      if (c === "*" && n === "/") {
        out[i] = " ";
        i++;
        out[i] = " ";
        state = CODE;
        removed.push([start, i + 1]);
        continue;
      }
      if (c !== "\n") out[i] = " ";
      continue;
    }

    if (state === LINE) {
      if (c === "\n") {
        state = CODE;
        removed.push([start, i]);
        continue;
      }
      out[i] = " ";
      continue;
    }
  }

  if (state === LINE) removed.push([start, src.length]);
  if (state === BLOCK) removed.push([start, src.length]);

  return { text: out.join(""), removedRanges: removed };
}

/** Split a call's argument text on top-level commas only (not inside (), {}, [] or strings). */
export function splitArgs(argText) {
  const parts = [];
  let depth = 0;
  let cur = "";
  let inDQ = false,
    inSQ = false,
    inTMPL = false,
    tmplDepth = 0;
  for (let i = 0; i < argText.length; i++) {
    const c = argText[i];
    if (inDQ) {
      if (c === "\\") {
        cur += c + (argText[i + 1] ?? "");
        i++;
        continue;
      }
      if (c === '"') inDQ = false;
      cur += c;
      continue;
    }
    if (inSQ) {
      if (c === "\\") {
        cur += c + (argText[i + 1] ?? "");
        i++;
        continue;
      }
      if (c === "'") inSQ = false;
      cur += c;
      continue;
    }
    if (inTMPL) {
      if (c === "\\") {
        cur += c + (argText[i + 1] ?? "");
        i++;
        continue;
      }
      if (c === "${") {
        tmplDepth++;
        cur += "${";
        i++;
        continue;
      }
      if (c === "}" && tmplDepth > 0) {
        tmplDepth--;
        cur += c;
        continue;
      }
      if (c === "`" && tmplDepth === 0) inTMPL = false;
      cur += c;
      continue;
    }
    if (c === '"') {
      inDQ = true;
      cur += c;
      continue;
    }
    if (c === "'") {
      inSQ = true;
      cur += c;
      continue;
    }
    if (c === "`") {
      inTMPL = true;
      cur += c;
      continue;
    }
    if (c === "(" || c === "{" || c === "[") {
      depth++;
      cur += c;
      continue;
    }
    if (c === ")" || c === "}" || c === "]") {
      depth--;
      cur += c;
      continue;
    }
    if (c === "," && depth === 0) {
      parts.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim());
}

/** Classify the arguments of one translation call. */
export function classifyArgs(argText) {
  const parts = splitArgs(argText);
  const first = parts[0] ?? "";
  const lit = first.match(/^"([^"]+)"$/) || first.match(/^'([^']+)'$/);
  if (!lit) return { key: null, literal: false, hasFallback: false, rest: "", first };
  const rest = parts.slice(1).join(", ").trim();
  const hasFallback =
    rest.startsWith('"') || rest.startsWith("'") || rest.startsWith("`") || rest.startsWith("{");
  return { key: lit[1], literal: true, hasFallback, rest, first };
}

/** Match bare `t(`, `<...>i18n.t(` (object name ends in "i18n"), or `getFixedT(`, but never `obj.t(`. */
const CALL_RE =
  /(?<![A-Za-z0-9_$.\-])(?:t|(?:(?:[A-Za-z_$][A-Za-z0-9_$]*\.)*i18n)\.t|getFixedT)\s*\(/g;

/** Collect the balanced argument text of a call whose `(` ends at parenOpenIndex. */
function readArgs(src, parenOpenIndex) {
  let depth = 1;
  let i = parenOpenIndex + 1;
  let inDQ = false,
    inSQ = false,
    sqSafe = false,
    inTMPL = false,
    tmplDepth = 0;
  while (i < src.length && depth > 0) {
    const c = src[i];
    if (inDQ) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === '"') inDQ = false;
      i++;
      continue;
    }
    if (inSQ) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "'") inSQ = false;
      i++;
      continue;
    }
    if (inTMPL) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "${") {
        tmplDepth++;
        i += 2;
        continue;
      }
      if (c === "}" && tmplDepth > 0) {
        tmplDepth--;
        i++;
        continue;
      }
      if (c === "`" && tmplDepth === 0) inTMPL = false;
      i++;
      continue;
    }
    if (c === '"') {
      inDQ = true;
      i++;
      continue;
    }
    if (c === "`") {
      inTMPL = true;
      i++;
      continue;
    }
    if (c === "'") {
      const prev = src.slice(0, i).match(/(\S)\s*$/)?.[1] ?? "";
      const openerish = prev === "" || /[;({[=,<>!&|?+\-*/]/.test(prev);
      const closeIdx = src.indexOf("'", i + 1);
      const lineEnd = src.indexOf("\n", i);
      sqSafe = openerish && closeIdx !== -1 && (lineEnd === -1 || closeIdx < lineEnd);
      if (sqSafe) inSQ = true;
      i++;
      continue;
    }
    if (c === "(" || c === "{" || c === "[") depth++;
    else if (c === ")" || c === "}" || c === "]") depth--;
    if (depth === 0) break;
    i++;
  }
  return src.slice(parenOpenIndex + 1, i);
}

/**
 * Scan one source file.
 * Returns { sites, dynamic, stats } where
 *   sites   = calls whose key is a string literal: {file,line,col,key,hasFallback,argPreview}
 *   dynamic = calls whose key is a variable/template (cannot be statically resolved)
 */
export function scanSource(src, file = "<source>") {
  const { text, removedRanges } = stripComments(src);
  const sites = [];
  const dynamic = [];
  let m;
  CALL_RE.lastIndex = 0;
  while ((m = CALL_RE.exec(text)) !== null) {
    const parenOpen = m.index + m[0].length - 1;
    const argText = readArgs(text, parenOpen);
    const info = classifyArgs(argText);
    const line = text.slice(0, m.index).split("\n").length;
    if (info.literal) {
      sites.push({
        file,
        line,
        col: m.index - text.lastIndexOf("\n", m.index - 1),
        key: info.key,
        hasFallback: info.hasFallback,
        argPreview: argText.replace(/\s+/g, " ").trim().slice(0, 90),
      });
    } else {
      dynamic.push({
        file,
        line,
        expr: (info.first || argText).replace(/\s+/g, " ").trim().slice(0, 70),
      });
    }
  }
  return { sites, dynamic, stats: { removedCommentRanges: removedRanges.length } };
}

/**
 * Raw-identifier leak detection for rendered markup.
 *
 * A token is a leak only when it equals a translation key CASE-SENSITIVELY. English labels are
 * Title Case ("Now", "Live", "Moderate"), while keys are lowercase/camelCase/snake_case
 * ("now", "moderateRain"), so real English text is not reported as a leak.
 */
export function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

export function visibleText(html) {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .split(/<[^>]*>/)
      .join(" "),
  )
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function findLeaks(html, keySet) {
  const keys = new Set(keySet);
  return visibleText(html).filter((t) => /^[a-z][A-Za-z0-9_]*$/.test(t) && keys.has(t));
}

export function attrValues(html, name) {
  const re = new RegExp(`${name}="([^"]*)"`, "g");
  const out = [];
  let m;
  while ((m = re.exec(html)) !== null) out.push(decodeEntities(m[1]));
  return out;
}
