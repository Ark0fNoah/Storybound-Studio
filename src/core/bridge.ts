import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Asset, Index, LogicalAsset } from "./assets";

export const native = isTauri();
export interface Settings {
  project: string;
  godot: string;
  archive: string;
}
export const defaults: Settings = { project: "", godot: "", archive: "" };
export interface GodotProjectAdapter {
  scan(project: string): Promise<Index>;
  cached(project: string): Promise<Index>;
  thumbnail(project: string, path: string): Promise<string>;
  importResources?: (paths: string[]) => Promise<void>;
  verifyResources?: (paths: string[]) => Promise<boolean>;
}
export interface StoryboundAdapter {
  resolveLogicalAssets(files: readonly Asset[]): Promise<LogicalAsset[]>;
  references(path: string): Promise<{ source: string; indirect: boolean }[]>;
  validateChange(
    paths: readonly string[],
  ): Promise<{ valid: boolean; reasons: string[] }>;
}

//───────────────────────────────────────
// Function/feature: Call native commands with a browser guard
//───────────────────────────────────────
export async function desktop<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!native) throw new Error("This action requires the desktop application.");
  return invoke<T>(command, args);
}

export const godot: GodotProjectAdapter = {
  scan: (project) => desktop("scan_project", { project }),
  cached: (project) => desktop("cached_index", { project }),
  thumbnail: (project, path) => desktop("thumbnail", { project, path }),
};

//───────────────────────────────────────
// Function/feature: Read or save workspace settings
//───────────────────────────────────────
export async function readSettings(): Promise<Settings> {
  if (native) return desktop("read_settings");
  const stored = JSON.parse(
    localStorage.getItem("storybound.settings") ?? "{}",
  ) as Partial<Settings> | null;
  return {
    project: typeof stored?.project === "string" ? stored.project : "",
    godot: typeof stored?.godot === "string" ? stored.godot : "",
    archive: typeof stored?.archive === "string" ? stored.archive : "",
  };
}

//───────────────────────────────────────
// Function/feature: Persist workspace settings
//───────────────────────────────────────
//───────────────────────────────────────
// Function/feature: Write settings through the native or browser store
//───────────────────────────────────────
export async function saveSettings(settings: Settings): Promise<Settings> {
  if (native) return desktop("save_settings", { settings });
  localStorage.setItem("storybound.settings", JSON.stringify(settings));
  return settings;
}
