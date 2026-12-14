import { describe, expect, it } from "vitest";
import {
  compact,
  decimal,
  dueLabel,
  formatBytes,
  formatDate,
  formatDateTime,
  formatTime,
  initials,
  inr,
  inrPrecise,
  integer,
  rupees,
  titleCase,
  toPaise,
  uptime,
} from "./format";

describe("money helpers", () => {
  it("formats paise as whole rupees", () => {
    const value = inr(1234500);
    expect(value).toContain("12,345");
    expect(value).toContain("₹");
  });

  it("formats paise with two decimals", () => {
    expect(inrPrecise(123455)).toContain("1,234.55");
  });

  it("converts paise to rupees and back", () => {
    expect(rupees(1234500)).toBe(12345);
    expect(toPaise("1234.56")).toBe(123456);
    expect(toPaise(undefined)).toBe(0);
    expect(toPaise("not-a-number")).toBe(0);
  });
});

describe("number helpers", () => {
  it("formats integers with Indian grouping", () => {
    expect(integer(1234567)).toBe("12,34,567");
    expect(integer(undefined)).toBe("0");
  });

  it("handles decimals and compact notation", () => {
    expect(decimal(null)).toBe("—");
    expect(decimal(12.345, 1)).toBe("12.3");
    expect(compact(1200)).toBe("1.2K");
  });
});

describe("date helpers", () => {
  it("formats valid dates and falls back for invalid input", () => {
    expect(formatDate("2026-01-15T10:30:00.000Z")).toBe("15 Jan 2026");
    expect(formatDateTime("2026-01-15T10:30:00.000Z")).toMatch(/15 Jan 2026/);
    expect(formatTime("2026-01-15T10:30:00.000Z")).toMatch(/\d{2}:\d{2}/);
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
  });
});

describe("text helpers", () => {
  it("title-cases enum-like values", () => {
    expect(titleCase("COLD_STORAGE")).toBe("Cold Storage");
    expect(titleCase("in-progress")).toBe("In Progress");
    expect(titleCase(undefined)).toBe("—");
  });

  it("derives initials", () => {
    expect(initials("Asha Devi")).toBe("AD");
    expect(initials("Ravi")).toBe("R");
    expect(initials("")).toBe("?");
  });

  it("labels due dates", () => {
    expect(dueLabel(-3)).toBe("3d overdue");
    expect(dueLabel(0)).toBe("Due today");
    expect(dueLabel(5)).toBe("in 5d");
    expect(dueLabel(undefined)).toBe("—");
  });
});

describe("system helpers", () => {
  it("formats bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("formats uptime", () => {
    expect(uptime(0)).toBe("—");
    expect(uptime(90)).toBe("1m");
    expect(uptime(3 * 3600 + 5 * 60)).toBe("3h 5m");
    expect(uptime(2 * 86400 + 3600)).toBe("2d 1h");
  });
});
