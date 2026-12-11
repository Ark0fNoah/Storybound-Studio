import type { Asset, Category, Index } from "./assets";

const rows: [string, string, Category, string, string, number][] = [
  [
    "Adrian",
    "Adrian-Happy.webp",
    "Character",
    "Shared library",
    "Active",
    42.6,
  ],
  ["Adrian", "Adrian-Happy.png", "Character", "Legacy story", "Legacy", 24.8],
  ["Maya", "Maya-Neutral.webp", "Character", "Shared library", "Active", 35.2],
  ["Leo", "Leo-Worried.webp", "Character", "Story-specific", "Active", 29.6],
  [
    "Student union café",
    "student_union_cafe_day.webp",
    "Background",
    "Shared library",
    "Active",
    12.4,
  ],
  [
    "University corridor",
    "university_corridor_evening.png",
    "Background",
    "Legacy story",
    "Duplicate",
    9.2,
  ],
  [
    "University corridor",
    "university_corridor_evening_copy.png",
    "Background",
    "Story-specific",
    "Duplicate",
    9.2,
  ],
  [
    "Campus theme",
    "campus_theme.ogg",
    "Audio",
    "Shared library",
    "Active",
    5.2,
  ],
  [
    "Library ambience",
    "library_ambience.ogg",
    "Audio",
    "Story-specific",
    "Active",
    2.8,
  ],
  [
    "Campus courtyard",
    "campus_courtyard_night.webp",
    "Background",
    "Shared library",
    "Missing",
    0,
  ],
];
const files: Asset[] = rows.map(
  ([name, filename, category, source, status, mb], i) => ({
    name,
    path: `fixtures/${filename}`,
    category,
    source,
    status,
    bytes: mb * 1_000_000,
    modified: rows.length - i,
    kind: "Source",
    logicalId: name,
    hash: status === "Duplicate" ? "fixture-identical" : undefined,
  }),
);
export const demoIndex: Index = {
  files,
  logicalAssets: [...new Set(files.map((file) => file.name))].map((name) => ({
    id: name,
    name,
    filePaths: files
      .filter((file) => file.name === name)
      .map((file) => file.path),
  })),
  warnings: [],
};
export const demoActivity = [
  {
    title: "Example project scan",
    detail: "3,482 illustrative assets indexed",
  },
  { title: "Asset index validated", detail: "Fixture metadata loaded" },
  { title: "Recovery configuration", detail: "Example activity" },
];
export const expressions = [
  "Neutral",
  "Happy",
  "Laughing",
  "Shy",
  "Flirty",
  "Surprised",
  "Worried",
  "Sad",
  "Angry",
  "Flustered",
];

export const demoOverview = {
  totalAssets: "3,482",
  storage: "4.82 GB",
  savings: "1.36 GB",
  reduction: "28.2% source reduction",
  review: "184",
  labels: ["Character portraits", "Backgrounds", "Audio", "Other assets"],
  amounts: [2.4e9, 1.65e9, 580e6, 190e6],
  storageLabels: ["2.40 GB", "1.65 GB", "580 MB", "190 MB"],
  recommendation: { optimisation: "940 MB", legacy: "82", references: "6" },
};
export const demoDuplicates = {
  exact: 76,
  visual: 108,
  legacy: 82,
  savings: "282 MB",
};
