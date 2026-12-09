// src/lib/aiWatercolor.guard.test.ts
//
// Tests for the input guard on the only endpoint in this app that costs the owner
// money per accepted call. Until 2026-12-08 the endpoint used
// `.validator((input) => input)`, so every rejection case below was accepted and
// forwarded into the prompt sent to the Lovable AI gateway.
//
// Run: vitest run src/lib/aiWatercolor.guard.test.ts
import { describe, expect, it } from "vitest";

import { validateGenerateWatercolorInput } from "@/lib/aiWatercolor.functions";
import {
  MAX_CITY_CHARS,
  MAX_REQUEST_BODY_CHARS,
  MAX_USER_PROMPT_CHARS,
  MAX_WEATHER_DESC_CHARS,
} from "@/lib/inputGuards";

const valid = () => ({ city: "Bangkok", userPrompt: "a temple at dawn" });

const messageOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    return (error as Error).message;
  }
  return "";
};

describe("validateGenerateWatercolorInput", () => {
  it("accepts a well-formed payload and returns the declared fields", () => {
    const result = validateGenerateWatercolorInput(valid());
    expect(result.city).toBe("Bangkok");
    expect(result.userPrompt).toBe("a temple at dawn");
  });

  // The old validator accepted every value in this list.
  it.each([
    ["a string", "just a string"],
    ["a number", 42],
    ["a boolean", true],
    ["an array", ["city", "prompt"]],
    ["null", null],
    ["undefined", undefined],
  ])("rejects %s", (_label, payload) => {
    expect(() => validateGenerateWatercolorInput(payload)).toThrow(/must be an object/);
  });

  it("rejects a missing required field", () => {
    expect(() => validateGenerateWatercolorInput({ city: "Bangkok" })).toThrow(
      /userPrompt is required/,
    );
    expect(() => validateGenerateWatercolorInput({ userPrompt: "x" })).toThrow(/city is required/);
  });

  it("rejects an empty or whitespace-only required field", () => {
    expect(() => validateGenerateWatercolorInput({ city: "  ", userPrompt: "x" })).toThrow(
      /city must not be empty/,
    );
    expect(() => validateGenerateWatercolorInput({ city: "Bangkok", userPrompt: "\n\t " })).toThrow(
      /userPrompt must not be empty/,
    );
  });

  it("rejects a prompt longer than the cap, and states the real length", () => {
    const over = "x".repeat(MAX_USER_PROMPT_CHARS + 1);
    expect(() => validateGenerateWatercolorInput({ city: "Bangkok", userPrompt: over })).toThrow(
      new RegExp(`userPrompt is too long \\(${MAX_USER_PROMPT_CHARS + 1} characters`),
    );
  });

  it("allows a prompt exactly at the cap", () => {
    const at = "x".repeat(MAX_USER_PROMPT_CHARS);
    expect(validateGenerateWatercolorInput({ city: "Bangkok", userPrompt: at }).userPrompt).toBe(
      at,
    );
  });

  it("counts length in code points, not UTF-16 units", () => {
    // Each emoji is 2 UTF-16 units but 1 code point. A `str.length` cap would
    // reject this payload, silently halving the prompt relative to the stated limit.
    const emojiOnly = "\u{1F3A8}".repeat(MAX_USER_PROMPT_CHARS);
    expect(() =>
      validateGenerateWatercolorInput({ city: "Bangkok", userPrompt: emojiOnly }),
    ).not.toThrow();

    const oneTooMany = "\u{1F3A8}".repeat(MAX_USER_PROMPT_CHARS + 1);
    expect(() =>
      validateGenerateWatercolorInput({ city: "Bangkok", userPrompt: oneTooMany }),
    ).toThrow(/too long/);
  });

  it("caps the optional weatherDesc too, since it is concatenated into the prompt", () => {
    const tooLong = "z".repeat(MAX_WEATHER_DESC_CHARS + 1);
    expect(() => validateGenerateWatercolorInput({ ...valid(), weatherDesc: tooLong })).toThrow(
      /weatherDesc is too long/,
    );
    // Absent and empty are both fine - it is genuinely optional.
    expect(validateGenerateWatercolorInput(valid()).weatherDesc).toBeUndefined();
    expect(
      validateGenerateWatercolorInput({ ...valid(), weatherDesc: "" }).weatherDesc,
    ).toBeUndefined();
  });

  it("trims the fields it accepts", () => {
    const result = validateGenerateWatercolorInput({
      city: "  Bangkok  ",
      userPrompt: "  temple  ",
    });
    expect(result.city).toBe("Bangkok");
    expect(result.userPrompt).toBe("temple");
  });

  it("drops unknown keys instead of forwarding them", () => {
    const result = validateGenerateWatercolorInput({
      ...valid(),
      model: "cheaper-one",
      size: "2048x2048",
      n: 9,
    }) as unknown as Record<string, unknown>;
    expect(result).not.toHaveProperty("model");
    expect(result).not.toHaveProperty("size");
    expect(result).not.toHaveProperty("n");
    expect(Object.keys(result).sort()).toEqual(["city", "userPrompt", "weatherDesc"]);
  });

  it("strips control characters that could hide a scheme", () => {
    // Written as escapes on purpose: a literal NUL in this source file would make
    // it binary to the editor and to the type gate.
    const cityWithNul = "Ban" + String.fromCharCode(0) + "gkok";
    const promptWithUS = "temple" + String.fromCharCode(31) + "art";
    const result = validateGenerateWatercolorInput({
      city: cityWithNul,
      userPrompt: promptWithUS,
    });
    expect(result.city).toBe("Bangkok");
    expect(result.userPrompt).toBe("templeart");
  });

  it("refuses an oversized body before doing any parsing work", () => {
    const huge = { city: "B", userPrompt: "y".repeat(MAX_REQUEST_BODY_CHARS + 1000) };
    expect(() => validateGenerateWatercolorInput(huge)).toThrow(/too large/);
  });

  it("reports a missing body as a shape problem, not a size problem", () => {
    // withinBodyLimit() returns false for null/undefined as well as for oversized
    // payloads, so checking size first mislabelled an empty request as "too large".
    expect(() => validateGenerateWatercolorInput(null)).toThrow(/must be an object/);
    expect(() => validateGenerateWatercolorInput(undefined)).toThrow(/must be an object/);
  });

  it("never echoes attacker-controlled values back in an error message", () => {
    const message = messageOf(() =>
      validateGenerateWatercolorInput({
        city: "Bangkok",
        userPrompt: "x".repeat(MAX_USER_PROMPT_CHARS + 5),
      }),
    );
    expect(message).not.toContain("xxxxxx");
  });

  it("collects every field problem at once rather than reporting one at a time", () => {
    const message = messageOf(() => validateGenerateWatercolorInput({ city: 7, userPrompt: 8 }));
    expect(message).toContain("city must be a string");
    expect(message).toContain("userPrompt must be a string");
  });
});

describe("caps are shared between client and server", () => {
  it("declares the same numbers the client enforces before sending", () => {
    expect(MAX_USER_PROMPT_CHARS).toBe(500);
    expect(MAX_CITY_CHARS).toBe(120);
    expect(MAX_WEATHER_DESC_CHARS).toBe(160);
    expect(MAX_REQUEST_BODY_CHARS).toBe(8192);
    // Per-field caps must fit inside the body cap, otherwise a payload could be
    // individually legal and still be refused as oversized.
    expect(MAX_USER_PROMPT_CHARS + MAX_CITY_CHARS + MAX_WEATHER_DESC_CHARS).toBeLessThan(
      MAX_REQUEST_BODY_CHARS,
    );
  });
});
