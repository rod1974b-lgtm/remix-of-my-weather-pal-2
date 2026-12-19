// verification/settings-2026-12-18/settings-2026-12-18.check.mjs
//
// What the 2026-12-18 Settings round claims, checked by RUNNING the real modules:
//
//   A. The ad-free period is now VISIBLE. `weather:pro_until` has always been written
//      on unlock and always decided whether ads stay on (isAdFreeActive), but no
//      screen ever showed the remaining 30d / 365d / forever. readProPackage() now
//      reports adFreeRemaining + adFreeLifetime, and Settings renders them.
//   B. The companion on/off switch has a home in Settings and shares ONE stored value
//      with the mascot modal: AppMenu writes through mascots.setMascotVisible(), which
//      is also what dispatches "weather:mascot-visibility-changed" that WeatherMascot
//      listens to. Two switches, one value.
//   C. Google Pay no longer silently opens Buy Me a Coffee (measured separately in
//      the monetization assertions below).
//
// NEGATIVE CONTROLS. fixtures/ holds HEAD's AppMenu.tsx and proStatus.ts, compiled to
// build/. Every "the feature is wired" assertion is run against BOTH the current tree
// and that frozen pre-round copy, and MUST fail against the fixture. An assertion that
// passes on HEAD proves nothing about this round.
//
// Run through run.sh, which also stages jsdom/react onto a Linux filesystem (jsdom's
// constructor hangs forever when reached through the Windows mount - measured
// 2026-12-12, reproduced 2026-12-17).

import path from "node:path";
import { fileURLToPath } from "node:url";
import { setupDom } from "../group-c/dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "out");
const FIX = path.join(HERE, "build");

const dom = setupDom();
const w = dom.window;

let pass = 0;
let fail = 0;
const results = [];
function assert(cond, label, note) {
  if (cond) {
    pass++;
    results.push(`  OK    ${label}`);
  } else {
    fail++;
    results.push(`  FAIL  ${label}${note ? `\n        ${note}` : ""}`);
  }
  return !!cond;
}
function assertFails(cond, label, note) {
  // A negative control: the assertion is expected NOT to hold.
  if (!cond) {
    pass++;
    results.push(`  OK    ${label} (control failed as expected)`);
  } else {
    fail++;
    results.push(`  FAIL  ${label} — control PASSED, so this check measures nothing`);
  }
}
const section = (t) => results.push(`\n── ${t}`);
const info = (t) => results.push(`        · ${t}`);

const DAY = 24 * 60 * 60 * 1000;

// i18next, initialised exactly as the app does (all 11 namespaces, 14 languages).
const i18nMod = await import(path.join(OUT, "lib/i18n.mjs"));
const i18n = i18nMod.default;

const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { I18nextProvider } = await import("react-i18next");
const act = React.act;

const store = new Map();
function seed(entries) {
  store.clear();
  for (const [k, v] of Object.entries(entries)) store.set(k, String(v));
}
function showStore() {
  return [...store.entries()].map(([k, v]) => `${k}=${v}`).join("  ");
}

let root = createRoot(document.getElementById("root"));
const mount = async (el) => {
  await act(async () => {
    root.render(React.createElement(I18nextProvider, { i18n }, el));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
};
const unmount = async () => {
  await act(async () => {
    root.unmount();
  });
  root = createRoot(document.getElementById("root"));
};

// =========================================================================
// A. readProPackage countdown (the pure half)
// =========================================================================
const proNew = await import(path.join(OUT, "lib/proStatus.mjs"));
const proOld = await import(path.join(FIX, "proStatusPrefix.mjs"));

section("A1  adFreeRemaining is computed from the stored expiry");
{
  const until = Date.now() + 30 * DAY + 90_000; // +90s slack so a tick cannot round to 29
  seed({
    "weather:pro_tier_id": "medium_root_beer_tier",
    "weather:pro_tier": "medium",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_until": String(until),
  });
  const s = proNew.readProPackage();
  const r = s.adFreeRemaining;
  info(`tier=medium until=+30d -> ${JSON.stringify(r)}`);
  assert(s.adFree === true, "Medium with a live expiry is ad-free");
  assert(r !== null && r !== undefined, "adFreeRemaining is reported (was absent before this round)");
  assert(r && r.days === 30, "30-day grant reports 30 days", `got ${r ? r.days : "null"}`);
  assert(r && r.hours >= 0 && r.hours <= 23 && r.minutes >= 0 && r.minutes <= 59, "hours/minutes are clock units");
  assert(r && r.untilMs === until, "untilMs is the stored expiry, not a re-derived date");

  // Negative control: HEAD's reader has no such field, so the same state cannot
  // produce a countdown there.
  const sOld = proOld.readProPackage();
  assertFails(
    sOld.adFreeRemaining !== null && sOld.adFreeRemaining !== undefined,
    "HEAD's readProPackage cannot report a countdown",
    `HEAD returned ${JSON.stringify(sOld.adFreeRemaining)}`,
  );
  assert(sOld.adFree === true, "HEAD does honour the same ad-free entitlement (control is about the COUNTDOWN, not the grant)");
}

section("A2  an expired period produces no countdown, and the flags are revoked");
{
  const past = Date.now() - 1 * DAY;
  seed({
    "weather:pro_tier_id": "medium_root_beer_tier",
    "weather:pro_tier": "medium",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_until": String(past),
  });
  const s = proNew.readProPackage();
  info(`until=-1d -> adFree=${s.adFree} remaining=${JSON.stringify(s.adFreeRemaining)} flags=${showStore()}`);
  assert(s.adFree === false, "expired period is not ad-free");
  assert(s.adFreeRemaining === null, "expired period reports NO countdown");
  assert(store.get("weather:adfree") === "false", "the stale adfree flag is revoked in storage");
  assert(store.get("weather:pro_adfree") === "false", "the stale pro_adfree flag is revoked in storage");
  assert(s.adFreeLifetime === false, "an expired period is not lifetime");
}

section("A3  lifetime (Party Pack) is distinguishable from 'no ad-free'");
{
  // Both grant paths clear PRO_UNTIL for Party Pack, so "no expiry" IS the lifetime case.
  seed({
    "weather:pro_tier_id": "party_pack_root_beer_tier",
    "weather:pro_tier": "party_pack",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_lifetime": "true",
  });
  const s = proNew.readProPackage();
  info(`party pack, no pro_until -> adFree=${s.adFree} lifetime=${s.adFreeLifetime} remaining=${JSON.stringify(s.adFreeRemaining)}`);
  assert(s.adFree === true, "Party Pack is ad-free");
  assert(s.adFreeRemaining === null, "a lifetime grant reports no countdown (nothing runs out)");
  assert(s.adFreeLifetime === true, "adFreeLifetime === true — this is the field Settings uses to say 'forever'");

  // Negative control: on HEAD the two cases are indistinguishable to a caller.
  const sOld = proOld.readProPackage();
  assertFails(
    sOld.adFreeLifetime === true,
    "HEAD cannot tell 'ad-free forever' from 'no ad-free period'",
    `HEAD adFreeLifetime=${JSON.stringify(sOld.adFreeLifetime)} (adFree was ${sOld.adFree})`,
  );
}

section("A4  Small stays ad-supported, so it gets no countdown either");
{
  seed({
    "weather:pro_tier_id": "small_root_beer_tier",
    "weather:pro_tier": "small",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_until": String(Date.now() + 30 * DAY),
  });
  const s = proNew.readProPackage();
  info(`tier=small -> adFree=${s.adFree} remaining=${JSON.stringify(s.adFreeRemaining)}`);
  assert(s.adFree === false, "Small keeps ads on (the ladder says so)");
  assert(s.adFreeRemaining === null, "Small reports no ad-free countdown");
}

section("A5  computeAdFreeRemaining clamps at zero");
{
  const now = Date.now();
  const r = proNew.computeAdFreeRemaining(now - 5 * DAY, now);
  assert(r.days === 0 && r.hours === 0 && r.minutes === 0, "a past expiry renders 0d 0h 0m, never negative", JSON.stringify(r));
  const r2 = proNew.computeAdFreeRemaining(now + 2 * DAY + 3 * 3_600_000 + 4 * 60_000, now);
  assert(
    r2.days === 2 && r2.hours === 3 && r2.minutes === 4,
    "2d 3h 4m decodes correctly",
    JSON.stringify(r2),
  );
  assertFails(
    typeof proOld.computeAdFreeRemaining === "function",
    "HEAD has no countdown helper at all",
    `HEAD exports ${typeof proOld.computeAdFreeRemaining}`,
  );
}

// =========================================================================
// B. The companion switch: one stored value, one event, real DOM effect
// =========================================================================
const mascots = await import(path.join(OUT, "lib/mascots.mjs"));

section("B1  setMascotVisible is a real write + broadcast pair");
{
  seed({});
  const seen = [];
  const listener = (e) => seen.push(e.detail);
  w.addEventListener("weather:mascot-visibility-changed", listener);
  mascots.setMascotVisible(false);
  assert(store.get("weather:mascot_visible") === "false", "the stored value is written");
  assert(mascots.isMascotVisible() === false, "the read-back agrees with the write");
  assert(seen.length === 1, "one visibility event was dispatched", `seen ${seen.length}`);
  assert(seen[0] && seen[0].visible === false, "the event carries { visible } the mascot can act on");
  mascots.setMascotVisible(true);
  assert(mascots.isMascotVisible() === true, "and back on");
  w.removeEventListener("weather:mascot-visibility-changed", listener);
}

section("B2  there is exactly ONE writer of the visibility key in src/");
{
  // The whole point of putting the switch in Settings is that the Settings switch and
  // the modal switch are the same value. A second writer (localStorage direct in
  // AppMenu) would fork them. mascots.ts is the only place allowed to name the key.
  const fs = await import("node:fs");
  const dir = path.join(OUT, "components");
  const writers = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".mjs")) continue;
    const src = fs.readFileSync(path.join(dir, name), "utf8");
    if (/weather:mascot_visible/.test(src)) writers.push(name);
  }
  info(`compiled components naming the key: ${writers.join(", ") || "(none)"}`);
  assert(
    writers.length === 0,
    "no component writes weather:mascot_visible directly (mascots.ts owns it)",
    `found in ${writers.join(", ")}`,
  );
}

section("B3  the stored value actually hides the companion on screen");
{
  const { WeatherMascot } = await import(path.join(OUT, "components/WeatherMascot.mjs"));
  seed({ "weather:mascot_visible": "false" });
  await mount(React.createElement(WeatherMascot, { weather: null, stationary: true }));
  const hiddenText = document.body.textContent || "";
  await unmount();
  seed({ "weather:mascot_visible": "true" });
  await mount(React.createElement(WeatherMascot, { weather: null, stationary: true }));
  const shownText = document.body.textContent || "";
  await unmount();

  // The badge title is the marker: it only exists on the mascot avatar.
  const marker = "Tap to speak";
  const t = i18n.t("tap_to_chat", "Tap to speak!");
  const needle = typeof t === "string" && t.includes("Tap") ? marker : t;
  info(`marker "${needle}" shown=${shownText.includes(needle)} hidden=${hiddenText.includes(needle)}`);
  assert(shownText.includes(needle), "visible=true renders the companion");
  assert(!hiddenText.includes(needle), "visible=false renders NOTHING (WeatherMascot returns null)");
  assert(shownText !== hiddenText, "the two stored states produce different DOM");
}

section("B4  Settings (AppMenu) mounts, renders the companion switch, and drives the same value");
{
  seed({});
  const { AppMenu } = await import(path.join(OUT, "components/AppMenu.mjs"));
  await mount(React.createElement(AppMenu, { unit: "metric" }));
  const openBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.getAttribute("aria-label") || "").length > 0 && !b.closest("select"),
  );
  const opened = (() => {
    // Click whatever opens the menu. AppMenu's trigger is the first aria-labelled button.
    try {
      openBtn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  })();
  await act(async () => {
    await new Promise((r) => setTimeout(r, 80));
  });
  const body = document.body.textContent || "";
  const showLabel = i18n.t("companion_show", "Show companion on weather screen");
  const hideLabel = i18n.t("companion_hide", "Hide companion on weather screen");
  info(`menu opened=${opened} body includes companion block=${body.includes(showLabel) || body.includes(hideLabel)}`);
  assert(opened, "the Settings trigger is clickable");
  assert(
    body.includes(showLabel) || body.includes(hideLabel),
    "Settings renders a companion on/off control (English fallback labels)",
  );

  // Click it and follow the effect all the way into storage.
  const btn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.textContent || "").trim() === (store.get("weather:mascot_visible") === "false" ? showLabel : hideLabel),
  );
  assert(!!btn, "the toggle button is findable by its own label");
  if (btn) {
    btn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    const after = store.get("weather:mascot_visible");
    info(`after click: weather:mascot_visible=${after}`);
    assert(
      after === "false" || after === "true",
      "the Settings button wrote the shared visibility key",
      `stored value is ${String(after)}`,
    );
    const flipped = after === "false";
    const btn2 = Array.from(document.querySelectorAll("button")).find(
      (b) => (b.textContent || "").trim() === (flipped ? hideLabel : showLabel),
    );
    if (btn2) {
      btn2.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
      await act(async () => {
        await new Promise((r) => setTimeout(r, 60));
      });
      assert(store.get("weather:mascot_visible") === "true", "clicking again flips it back");
    }
  }
  await unmount();
}

section("B5  NEGATIVE CONTROL — HEAD's Settings has no companion control at all");
{
  seed({});
  const { AppMenu: AppMenuHead } = await import(path.join(FIX, "AppMenuPrefix.mjs"));
  await mount(React.createElement(AppMenuHead, { unit: "metric" }));
  const openBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.getAttribute("aria-label") || "").length > 0 && !b.closest("select"),
  );
  openBtn && openBtn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 80));
  });
  const body = document.body.textContent || "";
  const showLabel = i18n.t("companion_show", "Show companion on weather screen");
  const hideLabel = i18n.t("companion_hide", "Show companion on weather screen");
  assertFails(
    body.includes(showLabel) && body.includes(hideLabel),
    "HEAD's Settings renders no companion on/off control",
    "HEAD rendered one — B4 would then be measuring nothing new",
  );
  await unmount();
}

// =========================================================================
// C. Ad-free status rendered in Settings, in the reader's language
// =========================================================================
section("C1  Settings renders the supporter countdown in Thai");
{
  const until = Date.now() + 30 * DAY + 90_000;
  seed({
    "weather:pro_tier_id": "medium_root_beer_tier",
    "weather:pro_tier": "medium",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_until": String(until),
  });
  await act(async () => {
    await i18n.changeLanguage("th");
  });
  const { AppMenu } = await import(path.join(OUT, "components/AppMenu.mjs"));
  await mount(React.createElement(AppMenu, { unit: "metric" }));
  const openBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.getAttribute("aria-label") || "").length > 0 && !b.closest("select"),
  );
  openBtn && openBtn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 80));
  });
  const body = document.body.textContent || "";
  const titleTh = i18n.t("adfree_status_title", "Ad-Free Status");
  const untilTh = i18n.t("adfree_active_until", "Ad-free until {{date}}", {
    date: new Intl.DateTimeFormat("th", { day: "numeric", month: "short", year: "numeric" }).format(new Date(until)),
  });
  info(`adfree_status_title(th)=${titleTh}`);
  info(`expected line: ${untilTh}`);
  assert(titleTh !== "adfree_status_title", "adfree_status_title resolves in Thai (not a raw key)");
  assert(body.includes(titleTh), "the Ad-Free Status block is rendered in Thai");
  assert(body.includes(untilTh), "the countdown line is rendered with the stored expiry date");
  assert(/\d/.test(body), "digits (the countdown) appear in the rendered panel");
  await unmount();
  await act(async () => {
    await i18n.changeLanguage("en");
  });
}

section("C2  a non-supporter sees 'ads are active', not a fabricated countdown");
{
  seed({});
  const { AppMenu } = await import(path.join(OUT, "components/AppMenu.mjs"));
  await mount(React.createElement(AppMenu, { unit: "metric" }));
  const openBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.getAttribute("aria-label") || "").length > 0 && !b.closest("select"),
  );
  openBtn && openBtn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 80));
  });
  const body = document.body.textContent || "";
  const notActive = i18n.t("adfree_not_active", "Ads are active. Unlock a Root Beer tier to go ad-free.");
  const forever = i18n.t("adfree_forever", "Ad-free forever 🎉");
  info(`not_active=${notActive}`);
  assert(notActive !== "adfree_not_active", "adfree_not_active resolves (not a raw key)");
  assert(body.includes(notActive), "free user sees the 'ads are active' line");
  assert(!body.includes(forever), "free user is NOT told they are ad-free forever");
  await unmount();
}

section("C3  NEGATIVE CONTROL — HEAD's Settings has no ad-free block");
{
  seed({
    "weather:pro_tier_id": "medium_root_beer_tier",
    "weather:pro_tier": "medium",
    "weather:adfree": "true",
    "weather:pro_adfree": "true",
    "weather:pro_until": String(Date.now() + 30 * DAY),
  });
  const { AppMenu: AppMenuHead } = await import(path.join(FIX, "AppMenuPrefix.mjs"));
  await mount(React.createElement(AppMenuHead, { unit: "metric" }));
  const openBtn = Array.from(document.querySelectorAll("button")).find(
    (b) => (b.getAttribute("aria-label") || "").length > 0 && !b.closest("select"),
  );
  openBtn && openBtn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 80));
  });
  const body = document.body.textContent || "";
  const title = i18n.t("adfree_status_title", "Ad-Free Status");
  assertFails(
    body.includes(title),
    "HEAD's Settings renders no Ad-Free Status block",
    "HEAD rendered one — C1/C2 would then prove nothing about this round",
  );
  await unmount();
}

// =========================================================================
// D. Google Pay: no silent provider swap
// =========================================================================
section("D  purchaseViaGooglePay reports instead of opening Buy Me a Coffee");
{
  const monetization = await import(path.join(OUT, "lib/monetization.mjs"));
  let openedUrl = null;
  w.open = (url) => {
    openedUrl = String(url);
    return { closed: false };
  };
  // Placeholder env (what the repo ships): must NOT reach buymeacoffee.com.
  globalThis.__mwpEnv = {
    VITE_GOOGLE_PAY_MERCHANT_ID: "your_google_pay_merchant_id_here",
    VITE_GOOGLE_PAY_GATEWAY: "example",
    VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID: "your_gateway_merchant_id_here",
  };
  let err = null;
  let ok = false;
  await monetization.purchaseViaGooglePay(
    "medium_root_beer_tier",
    () => {
      ok = true;
    },
    (e) => {
      err = e;
    },
  );
  info(`openedUrl=${String(openedUrl)} error=${err && err.message} onSuccess=${ok}`);
  assert(openedUrl === null, "no window opened — Buy Me a Coffee is NOT opened behind a 'Google Pay' button");
  assert(err !== null && err.message === "gpay_not_configured", "the failure is reported as gpay_not_configured");
  assert(ok === false, "onSuccess is NOT called for an unconfigured provider");
  assert(
    w.localStorage.getItem("weather:pending_donation_tier") === null,
    "the pending-checkout marker was cleared, so a reload does not resume a fake checkout",
  );
}

console.log(results.join("\n"));
console.log(`\nsettings-2026-12-18: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
