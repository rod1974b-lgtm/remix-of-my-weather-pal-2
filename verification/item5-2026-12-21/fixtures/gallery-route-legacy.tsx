// verification/item5-2026-12-21/fixtures/gallery-route-legacy.tsx
//
// FROZEN PRE-FIX CONTROL — the /gallery route page as it was before item 5.
//
// This fixture MUST FAIL the item-5 assertions. If it passes any of them, that
// assertion is blind and proves nothing. (Same contract as group-c's fixtures.)
//
// The group-c fixtures inline everything — no `@/` imports, no i18next — because
// the fixture tsconfig compiles the file standalone and the harness has no Router
// provider. This fixture follows the same rule: the slot-limit maths and the
// hardcoded getAllAvailableArtworks(city, 0, "clear", country) call are the
// pre-fix code, inlined; the t() lookups are plain strings because the source
// assertions are about KEYS and CALLS, not rendered translations.
//
// What it deliberately reproduces (from verification/group-d/fixtures/gallery-route-legacy.tsx,
// the copy the Dec rounds froze from root):
//   · light theme  (bg-background text-foreground)
//   · two tabs     ("curated" | "my_slots")
//   · its own SlotLimitInfo + getUserSlotLimits with the 999 unlimited sentinel
//   · getAllAvailableArtworks(curatedCity, 0, "clear", curatedCountry)
//   · its own curated-card markup (no GalleryCityTab / GallerySlotsTab / GalleryStudioTab)

import { useState, useMemo } from "react";

interface SlotLimitInfo {
  baseSlots: number;
  bonusSlots: number;
  totalSlots: number;
  adHoursLeft: number;
  unlockedTierName: string;
  isUnlimited: boolean;
}

// The pre-fix slot maths. `base` falls through to 999 ("Unlimited") for a free
// visitor with no paid tier — which is how the page printed "My Slots (0/999)".
function getUserSlotLimits(): SlotLimitInfo {
  const base = 999;
  const bonus = 0;
  return {
    baseSlots: base,
    bonusSlots: bonus,
    totalSlots: Math.min(base + bonus, 999),
    adHoursLeft: 0,
    unlockedTierName: "Free",
    isUnlimited: false,
  };
}

// The pre-fix artwork lookup: hardcoded weather code 0 and description "clear".
function getAllAvailableArtworks(_city: string, code: number, desc: string, _country: string): string[] {
  void code;
  void desc;
  return ["/backgrounds/vibrant/bangkok_sunny.jpg", "/backgrounds/vibrant/bangkok_rain.jpg"];
}

export function LegacyArtGalleryPage() {
  const [activeTab, setActiveTab] = useState<"curated" | "my_slots">("curated");
  const [curatedCity] = useState<string>("Bangkok");
  const [curatedCountry] = useState<string>("Thailand");
  const [slotLimits] = useState<SlotLimitInfo>(getUserSlotLimits());
  const [savedArtworks] = useState<{ url: string; title: string }[]>([]);

  const curatedList = useMemo(() => {
    const urls = getAllAvailableArtworks(curatedCity, 0, "clear", curatedCountry);
    return urls.map((url, idx) => ({
      id: `curated-${idx}-${url.slice(-12)}`,
      url,
      title: `${curatedCity} #${idx + 1}`,
    }));
  }, [curatedCity, curatedCountry]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="bg-background/80 border-b border-border/60 px-4 py-3">
        <h1 className="text-base sm:text-lg font-extrabold">
          <span>🎨</span>
          <span>Art Gallery</span>
        </h1>
      </header>

      <div className="border-b border-border/60 px-4 flex gap-4 bg-card/30">
        <button type="button" onClick={() => setActiveTab("curated")}>
          🏛️ Curated Landmarks ({curatedList.length})
        </button>
        <button type="button" onClick={() => setActiveTab("my_slots")}>
          🖼️ My Wallpaper Slots ({savedArtworks.filter(Boolean).length}/{slotLimits.totalSlots})
        </button>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6">
        {activeTab === "curated" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {curatedList.map((art) => (
              <div key={art.id} className="rounded-2xl border border-border/70 bg-card">
                <img src={art.url} alt={art.title} />
                <button type="button">Apply</button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export { getUserSlotLimits };
