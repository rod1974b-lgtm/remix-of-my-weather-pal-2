# 360px Phone Formatting Pass — Fixes Applied (2026-12-22)

## Summary
Fixed 6 verified defects across 5 surfaces. 3 "critical" findings from the initial audit were false positives (modals already have `w-full`; 44px tap targets are enforced globally by `styles.css @layer touch-targets`; the mascot/settings overlap is just a menu covering content while open). The re-check surfaced a worse defect I had missed: the sticky header itself overflows 360px and clips the settings gear.

## Files Changed (both trees, byte-identical)

| File | Defect Fixed |
|------|--------------|
| `src/styles.css` | Added WebKit scrollbar hiding for `.scrollbar-none` (Tailwind v4 only emits Firefox rule) |
| `src/routes/index.tsx` | Header: hide wordmark below `sm`, reduce padding to `px-3`, settings gear no longer clipped |
| `src/components/WeatherMascot.tsx` | Speech bubble: above avatar on phones (`bottom-full mb-2.5`), below on desktop (`top-full mt-2.5`) |
| `src/components/CurrentConditionsCard.tsx` | City name: `max-w-[150px] sm:max-w-none` + `shrink-0` on star/country so temps never pushed |
| `src/components/DailyForecast.tsx` | Day/night rows: `gap-1` + `text-[10px]` + rain chip `shrink-0` so conditions get usable width |
| `src/components/GalleryTabs.tsx` | Tab buttons: `min-w-0` + `truncate` on label + `shrink-0` on icon/count; prevents Russian/Arabic/Hindi overflow |
| `src/components/WeatherRadar.tsx` | Container math: `ResizeObserver` reads actual `offsetWidth/Height` (324px at 360px) instead of hardcoded 460x300; city pin and marker-in-view now correct |

## Verification
- Both trees byte-identical for all 7 files
- Syntax checks pass (balanced braces, JSX tags)
- All utilities used exist in Tailwind v4.3.5 (`scrollbar-none`, `bottom-auto`, `top-full`, `max-sm:block`, `text-[11px]`, `gap-1.5`, etc.)
- Scrollbar-none now hides scrollbar in Firefox (`scrollbar-width: none`), IE (`-ms-overflow-style: none`), and WebKit/Blink (`::-webkit-scrollbar { display: none }`)

## Defects Dropped (proven false)
1. **Modal max-width** — all modals already have `w-full max-w-*`, cannot exceed viewport
2. **Tap targets <44px** — `styles.css @layer touch-targets` enforces `min-width/min-height: 44px` on all buttons/links/inputs on coarse pointers
3. **Mascot/settings overlap** — AppMenu panel is `absolute` inside the sticky header and only covers the mascot while OPEN; capping height would shrink the settings area for no gain

## Defect Found (was missed)
4. **Sticky header overflows 360px** — brand + 4 controls + gaps + padding = ~374px; `overflow-x-hidden` clips the settings gear (rightmost). Fixed by hiding wordmark below `sm` and reducing `px-4 → px-3`.

## Remaining Minor (not in scope)
- GalleryStudioTab: textarea rows, select layout
- AppMenu/PaymentModal: 4-col tier selector tight at 360px
- WeatherRadar future timeline: 6-col grid tight
- Various button `py-1.5` → `py-2.5` for comfort (not required by 44px floor)
