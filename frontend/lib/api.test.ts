import { describe, expect, it } from "vitest";
import { buildQuery } from "./api";

describe("buildQuery", () => {
  it("serializes primitives and arrays, skipping empty values", () => {
    expect(buildQuery({ q: "pump", page: 2, active: true, empty: "", none: null, types: ["A", "B"] })).toBe(
      "?q=pump&page=2&active=true&types=A&types=B",
    );
  });

  it("returns an empty string when there is no usable query", () => {
    expect(buildQuery()).toBe("");
    expect(buildQuery({ a: undefined, b: "", c: null })).toBe("");
  });
});
