// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  duplicateGroups,
  filterAssets,
  size,
  type Asset,
} from "../src/core/assets";
import {
  defaults,
  desktop,
  readSettings,
  saveSettings,
} from "../src/core/bridge";
import { demoIndex } from "../src/core/fixtures";
import { dimensions, savings } from "../src/core/optimisation";
import { previewPlans, type Plan } from "../src/core/queue";

const duplicate = demoIndex.files.find((file) => file.hash) as Asset;

//───────────────────────────────────────
// Function/feature: Verify catalogue, storage, settings and queue rules
//───────────────────────────────────────
describe("catalogue and measurement", () => {
  it("filters by category, status and text, then sorts by size", () => {
    expect(
      filterAssets(demoIndex.files, "adrian", "Character", "Legacy"),
    ).toHaveLength(1);
    expect(
      filterAssets(demoIndex.files, " story ", "Audio", "All", "Largest").map(
        (file) => file.bytes,
      ),
    ).toEqual([2_800_000]);
    expect(
      filterAssets(demoIndex.files, "", "Character", "All", "Largest")[0].bytes,
    ).toBe(42_600_000);
  });
  it("groups matching source hashes and excludes generated outputs", () => {
    expect(duplicateGroups(demoIndex.files)).toHaveLength(1);
    expect(
      duplicateGroups([{ ...duplicate, kind: "Imported cache" }, duplicate]),
    ).toEqual([]);
    expect(duplicateGroups([duplicate, { ...duplicate, bytes: 1 }])).toEqual(
      [],
    );
  });
  it("formats decimal bytes and preserves sign for growth", () => {
    expect(size(42_600_000)).toBe("42.6 MB");
    expect(size(4_820_000_000)).toBe("4.82 GB");
    expect(size(-1_500)).toBe("-1.5 KB");
  });
  it("calculates measured savings and scales without upsampling", () => {
    expect(savings(100, 125)).toEqual({ bytes: -25, percent: -25 });
    expect(savings(0, 0).percent).toBe(0);
    expect(dimensions(600, 300, 240)).toEqual({ width: 240, height: 120 });
    expect(dimensions(600, 300, 720)).toEqual({ width: 600, height: 300 });
  });
});

describe("browser settings", () => {
  beforeEach(() => localStorage.clear());
  it("persists settings and defaults missing fields", async () => {
    expect(await readSettings()).toEqual(defaults);
    const saved = { ...defaults, godot: "test-godot" };
    await saveSettings(saved);
    expect(await readSettings()).toEqual(saved);
  });
  it("rejects native functionality in the browser", async () => {
    await expect(desktop("scan_project")).rejects.toThrow(
      "desktop application",
    );
  });
});

describe("queue preview", () => {
  it("flags conflicting paths without mutating staged operations", () => {
    const plan: Plan = {
      id: "a",
      label: "Review",
      source: "art/old.png",
      destination: "Archive\\new.png",
      status: "Pending",
    };
    const second: Plan = {
      id: "b",
      label: "Review",
      source: "archive/new.png",
      status: "Pending",
    };
    expect(previewPlans([plan, second]).map((item) => item.status)).toEqual([
      "Blocked",
      "Blocked",
    ]);
    expect(previewPlans([plan])[0].status).toBe("Requires review");
    expect(plan.status).toBe("Pending");
  });
});
