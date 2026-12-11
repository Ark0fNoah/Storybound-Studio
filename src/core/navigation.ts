import {
  LayoutGrid,
  Layers,
  UserRound,
  Images,
  Music,
  Upload,
  Sparkles,
  Copy,
  Link2,
  Archive,
  List,
  History,
  Settings,
} from "lucide-react";
export const groups = [
  [
    "Workspace",
    [
      ["Overview", LayoutGrid],
      ["All assets", Layers],
      ["Characters", UserRound],
      ["Backgrounds", Images],
      ["Audio", Music],
    ],
  ],
  [
    "Asset tools",
    [
      ["Import assets", Upload],
      ["Image optimiser", Sparkles],
      ["Duplicates", Copy],
      ["References", Link2],
      ["Archive", Archive],
    ],
  ],
  [
    "Management",
    [
      ["Change queue", List],
      ["Activity", History],
    ],
  ],
  [
    "Application",
    [
      ["Settings", Settings],
      ["Design system", Layers],
    ],
  ],
] as const;
export type Page = (typeof groups)[number][1][number][0];

//───────────────────────────────────────
// Function/feature: Read a supported screen from the URL
//───────────────────────────────────────
export function currentPage(showDesign: boolean): Page {
  const hash = location.hash.slice(1);
  for (const [, pages] of groups)
    for (const [page] of pages)
      if (
        hash === page.toLowerCase().replaceAll(" ", "-") &&
        (page !== "Design system" || showDesign)
      )
        return page;
  return "Overview";
}
