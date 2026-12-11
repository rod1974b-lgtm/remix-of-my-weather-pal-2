import { describe, expect, it } from "vitest";
import { buildCspHeader } from "./contentSecurityPolicy";

describe("page bootstrap security", () => {
  it("allows the request's trusted inline scripts but not arbitrary inline scripts", () => {
    const policy = buildCspHeader(["first-script-hash"]);
    const scripts = policy.split("; ").find((directive) => directive.startsWith("script-src "));
    expect(scripts).toContain("'sha256-first-script-hash'");
    expect(scripts).not.toContain("'unsafe-inline'");
  });

  it("does not reuse another response's trusted scripts", () => {
    expect(buildCspHeader(["second-script-hash"])).toContain("'sha256-second-script-hash'");
    expect(buildCspHeader(["second-script-hash"])).not.toContain("'sha256-first-script-hash'");
  });

  it("allows all weather data providers used by the app", () => {
    const connects = buildCspHeader(["first-script-hash"])
      .split("; ")
      .find((directive) => directive.startsWith("connect-src "));
    for (const host of [
      "api.open-meteo.com",
      "geocoding-api.open-meteo.com",
      "air-quality-api.open-meteo.com",
      "api.rainviewer.com",
      "photon.komoot.io",
      "api.bigdatacloud.net",
      "data.tmd.go.th",
    ]) {
      expect(connects).toContain(`https://${host}`);
    }
  });
});
