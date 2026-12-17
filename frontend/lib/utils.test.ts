import { describe, expect, it } from "vitest";
import { cn, docId, refId, refLabel, refName } from "./utils";

describe("cn", () => {
  it("merges conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", false && "hidden", undefined, "font-medium")).toBe("text-sm font-medium");
  });
});

describe("reference helpers", () => {
  it("resolves ids from strings and populated documents", () => {
    expect(refId("abc")).toBe("abc");
    expect(refId({ id: "one", _id: "two" })).toBe("one");
    expect(refId({ _id: "two" })).toBe("two");
    expect(refId(null)).toBeUndefined();
  });

  it("resolves display names", () => {
    expect(refName({ name: "Cold Storage A" })).toBe("Cold Storage A");
    expect(refName({ code: "CS-A" })).toBe("CS-A");
    expect(refName({ email: "farmer@sunphora.test" })).toBe("farmer@sunphora.test");
    expect(refName("abc")).toBeUndefined();
  });

  it("falls back through name, id and default label", () => {
    expect(refLabel({ name: "Site A", id: "abc" })).toBe("Site A");
    expect(refLabel({ id: "abc" })).toBe("abc");
    expect(refLabel(null, "Unknown")).toBe("Unknown");
  });

  it("resolves document ids", () => {
    expect(docId({ id: "a", _id: "b" })).toBe("a");
    expect(docId({ _id: "b" })).toBe("b");
    expect(docId(null)).toBe("");
  });
});
