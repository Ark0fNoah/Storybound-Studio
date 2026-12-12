export type Category = "Image" | "Character" | "Background" | "Audio" | "Other";
export type FileKind =
  | "Source"
  | "Import settings"
  | "Imported cache"
  | "Generated"
  | "Missing reference";
export interface Asset {
  path: string;
  name: string;
  category: Category;
  kind: FileKind;
  bytes: number;
  modified: number;
  hash?: string;
  width?: number;
  height?: number;
  status?: string;
  source?: string;
  logicalId?: string;
  referenceCount?: number;
}
export interface LogicalAsset {
  id: string;
  name: string;
  filePaths: string[];
  category?: Category;
  source?: string;
  status?: string;
}
export interface Index {
  files: Asset[];
  logicalAssets: LogicalAsset[];
  warnings: string[];
}
export const emptyIndex: Index = { files: [], logicalAssets: [], warnings: [] };

//───────────────────────────────────────
// Function/feature: Format byte counts
//───────────────────────────────────────
export function size(bytes: number): string {
  const magnitude = Math.abs(bytes);
  if (magnitude < 1000) return `${bytes} B`;
  const power = Math.min(3, Math.floor(Math.log10(magnitude) / 3));
  return `${(bytes / 1000 ** power).toFixed(power === 3 ? 2 : 1)} ${["B", "KB", "MB", "GB"][power]}`;
}

//───────────────────────────────────────
// Function/feature: Filter and sort asset inventory
//───────────────────────────────────────
export function filterAssets(
  files: Asset[],
  query: string,
  category?: Category,
  filter = "All",
  sort = "Name",
) {
  const term = query.trim().toLowerCase();
  return files
    .filter(
      (file) =>
        (!category || category === file.category) &&
        (filter === "All" || filter === file.kind || filter === file.status) &&
        `${file.name} ${file.path} ${file.source ?? ""}`
          .toLowerCase()
          .includes(term),
    )
    .sort((a, b) =>
      sort === "Largest"
        ? b.bytes - a.bytes
        : sort === "Latest"
          ? b.modified - a.modified
          : a.name.localeCompare(b.name),
    );
}

//───────────────────────────────────────
// Function/feature: Group byte-identical source files
//───────────────────────────────────────
export function duplicateGroups(files: Asset[]) {
  const groups = new Map<string, Asset[]>();
  for (const file of files) {
    if (file.kind !== "Source" || !file.hash) continue;
    const key = `${file.bytes}:${file.hash}`;
    const group = groups.get(key) ?? [];
    group.push(file);
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}
