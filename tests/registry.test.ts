import { describe, expect, it } from "vitest";
import { featureIdsFor } from "../src/registry/features.js";
import { FeatureResolutionError, resolveFeatures } from "../src/registry/resolve.js";
import { DEFAULT_BLUEPRINT } from "../src/types.js";
import { validateCombinations } from "../src/schema/validate-combo.js";

describe("feature registry", () => {
  it("resolves default blueprint features without conflicts", () => {
    const features = resolveFeatures(featureIdsFor(DEFAULT_BLUEPRINT), DEFAULT_BLUEPRINT);
    const ids = features.map((feature) => feature.id);
    expect(ids).toContain("core");
    expect(ids).toContain("postgresql");
    expect(ids).toContain("prisma");
    expect(ids).toContain("auth-jwt-refresh");
  });

  it("rejects mongoose with postgresql", () => {
    const errors = validateCombinations({
      ...DEFAULT_BLUEPRINT,
      orm: "mongoose",
    });
    expect(errors.some((error) => error.includes("Mongoose"))).toBe(true);
  });

  it("rejects queues without redis", () => {
    const errors = validateCombinations({
      ...DEFAULT_BLUEPRINT,
      queues: true,
      redis: false,
    });
    expect(errors.some((error) => error.includes("Redis"))).toBe(true);
  });

  it("throws on unknown features", () => {
    expect(() => resolveFeatures(["not-a-feature"])).toThrow(FeatureResolutionError);
  });
});
