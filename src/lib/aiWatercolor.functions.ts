// src/lib/aiWatercolor.functions.ts
import { createServerFn } from "@tanstack/react-start";
import { logError } from "@/lib/errorHandling";
import {
  MAX_CITY_CHARS,
  MAX_ENHANCED_PROMPT_CHARS,
  MAX_REQUEST_BODY_CHARS,
  MAX_USER_PROMPT_CHARS,
  MAX_WEATHER_DESC_CHARS,
  assembleCappedPrompt,
  isPlainObject,
  readTextField,
  withinBodyLimit,
} from "@/lib/inputGuards";

export interface GenerateWatercolorInput {
  city: string;
  userPrompt: string;
  weatherDesc?: string | undefined;
}

export interface GenerateWatercolorResult {
  imageUrl: string;
  prompt: string;
}

/**
 * Real validation for the one endpoint in this app that costs the owner money
 * per call. It used to be `.validator((input) => input)`, which accepted any
 * JSON at all - a string, an Array, null, an object with a megabyte of text, or
 * a payload full of extra keys - and forwarded it into the prompt sent to the
 * Lovable AI gateway. See the header of src/lib/inputGuards.ts for the full
 * rationale; in short: the CSRF middleware in src/start.ts blocks cross-site
 * POSTs but has nothing to say about this page calling its own endpoint, so the
 * size and shape cap has to live here.
 *
 * Throwing (rather than truncating) is deliberate: a silently shortened prompt
 * looks to the user like the model ignored them.
 */
// Exported so the guard is testable in isolation (see src/lib/aiWatercolor.guard.test.ts).
// Otherwise the only way to exercise it is a real POST to the paid endpoint.
export function validateGenerateWatercolorInput(input: unknown): GenerateWatercolorInput {
  // Shape first, size second. `withinBodyLimit` returns false for undefined/null as
  // well as for oversized payloads, so checking size first reported a missing body
  // as "too large" - a message that sends the wrong person to the wrong problem.
  if (!isPlainObject(input)) {
    throw new Error("Request must be an object containing city and userPrompt.");
  }
  if (!withinBodyLimit(input, MAX_REQUEST_BODY_CHARS)) {
    throw new Error("Request is too large to process.");
  }

  const problems: string[] = [];

  const city = readTextField(input, { field: "city", max: MAX_CITY_CHARS });
  if (city.error) problems.push(city.error);

  const userPrompt = readTextField(input, {
    field: "userPrompt",
    max: MAX_USER_PROMPT_CHARS,
  });
  if (userPrompt.error) problems.push(userPrompt.error);

  // Optional, but still capped and cleaned: it is concatenated into the prompt.
  const weatherDesc = readTextField(input, {
    field: "weatherDesc",
    max: MAX_WEATHER_DESC_CHARS,
    optional: true,
  });
  if (weatherDesc.error) problems.push(weatherDesc.error);

  if (problems.length > 0) {
    throw new Error(problems.join(" "));
  }

  // Only declared fields survive, so extra keys cannot be smuggled into the
  // request the handler serialises.
  return {
    city: city.value as string,
    userPrompt: userPrompt.value as string,
    weatherDesc: weatherDesc.value,
  };
}

export const generateWatercolorFn = createServerFn({ method: "POST" })
  .validator(validateGenerateWatercolorInput)
  .handler(async ({ data }): Promise<GenerateWatercolorResult> => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      throw new Error("Missing LOVABLE_API_KEY on the server.");
    }

    const { city, userPrompt, weatherDesc } = data;

    // Backstop, not the real gate: `validateGenerateWatercolorInput` above has
    // already required and trimmed both fields. This stays because a handler can
    // be reached without its validator if a future refactor drops the .validator()
    // step, and sending an empty prompt to a paid endpoint is the one outcome
    // worth guarding twice.
    if (!city || !userPrompt) {
      throw new Error("City name and prompt description are required.");
    }

    // assembleCappedPrompt enforces the TOTAL length, so the cap still holds if
    // another piece is appended to the prompt later.
    const enhancedPrompt = assembleCappedPrompt(
      [
        `Vibrant artistic watercolor painting of landmark scenery in ${city}.`,
        weatherDesc ? `Weather mood: ${weatherDesc}.` : "",
        `Scene details: ${userPrompt}.`,
        "Style: fluid wet-in-wet watercolor wash, visible paper texture, luminous atmospheric lighting, rich pigment blooms, loose painterly brushwork, cinematic panoramic composition, no text, no watermarks.",
      ],
      MAX_ENHANCED_PROMPT_CHARS,
    );

    const response = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-image-2.5-sunburst",
        prompt: enhancedPrompt,
        size: "1024x1024",
        n: 1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      logError("aiWatercolor:generateWatercolorFn", `AI Gateway error: ${errorText}`, {
        status: response.status,
      });
      throw new Error("AI image generation failed. Please try again.");
    }

    const resJson = await response.json();
    const b64 = resJson.data?.[0]?.b64_json;
    const directUrl = resJson.data?.[0]?.url;

    const imageUrl = b64 ? `data:image/png;base64,${b64}` : directUrl || "";

    if (!imageUrl) {
      throw new Error("No image was returned from the model.");
    }

    return { imageUrl, prompt: enhancedPrompt };
  });
