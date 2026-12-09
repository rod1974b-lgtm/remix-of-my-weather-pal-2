// Global type augmentations for test environment
// This file makes vitest's Mock type available on the global Storage interface
// AND on the global `localStorage` binding specifically, so that
// `localStorage.getItem.mockImplementation()` type-checks.
//
// vitest exports `Mock` from the main entry point (not from vitest/globals),
// so we import it from "vitest" directly.
// We use a module augmentation on "vitest" itself to make the type available
// through the global vi binding, which is what the test setup uses.
import "vitest";
import type { Mock } from "vitest";

declare module "vitest" {
  interface Vi {
    // Expose the Mock type so test files can import it from vitest if needed
    Mock: typeof Mock;
  }
}

declare global {
  // Augment the Storage interface (affects all Storage objects)
  interface Storage {
    getItem: Mock<string | null, [string]>;
    setItem: Mock<void, [string, string]>;
    removeItem: Mock<void, [string]>;
    clear: Mock<void, []>;
    key: Mock<string | null, [number]>;
    length: number;
  }

  // Also explicitly declare `localStorage` so TS knows it has these methods
  // without needing to look up the global `localStorage: Storage` binding.
  var localStorage: Storage & {
    getItem: Mock<string | null, [string]>;
    setItem: Mock<void, [string, string]>;
    removeItem: Mock<void, [string]>;
    clear: Mock<void, []>;
    key: Mock<string | null, [number]>;
    length: number;
  };
}
