// Non-destructive resolution hook: maps the bare specifier "vitest" to our shim,
// leaving the project's real node_modules untouched.
const SHIM = new URL("./vshim.mjs", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "vitest" || specifier === "vitest/globals") {
    return { url: SHIM, shortCircuit: true, format: "module" };
  }
  return nextResolve(specifier, context);
}
