import {
  Archive,
  Copy,
  Database,
  Layers,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { duplicateGroups, size, type Asset, type Index } from "../core/assets";
import { demoOverview } from "../core/fixtures";
import type { Page } from "../core/navigation";
import {
  Button,
  Header,
  Jump,
  Metric,
  Notice,
  Panel,
  Recommendation,
} from "../ui/components";
import { AssetTable } from "./Library";

interface Props {
  index: Index;
  demo: boolean;
  busy: boolean;
  project: string;
  scan: () => void;
  go: (page: Page) => void;
  inspect: (asset: Asset) => void;
}

//───────────────────────────────────────
// Function/feature: Summarise source storage and review activity
//───────────────────────────────────────
export function Overview({
  index,
  demo,
  busy,
  project,
  scan,
  go,
  inspect,
}: Props) {
  const sources = index.files.filter((file) => file.kind === "Source");
  const total = sources.reduce((sum, file) => sum + file.bytes, 0);
  const matches = duplicateGroups(sources);
  const savings = matches.reduce(
    (sum, group) => sum + group[0].bytes * (group.length - 1),
    0,
  );
  const labels = demo
    ? demoOverview.labels
    : ["Images", "Audio", "Other assets"];
  const amounts = demo
    ? demoOverview.amounts
    : ["Image", "Audio", "Other"].map((category) =>
        sources
          .filter((file) => file.category === category)
          .reduce((sum, file) => sum + file.bytes, 0),
      );
  const palette = [
    "var(--oum-accent)",
    "var(--sb-chart-secondary)",
    "var(--sb-chart-tertiary)",
    "var(--sb-chart-other)",
  ];
  const chartTotal = amounts.reduce((sum, bytes) => sum + bytes, 0);
  const recent = demo
    ? [0, 1, 4, 5].map((i) => index.files[i])
    : [...index.files].sort((a, b) => b.modified - a.modified).slice(0, 4);
  return (
    <>
      <Header
        title="Asset overview"
        description="Manage, optimise and maintain your Storybound assets."
        action={
          <Button
            primary
            icon={RefreshCw}
            disabled={busy}
            onClick={project || demo ? scan : () => go("Settings")}
          >
            {busy
              ? "Scanning…"
              : project || demo
                ? "Scan project"
                : "Connect project"}
          </Button>
        }
      />
      <div className="metrics">
        <Metric
          title="Total assets"
          value={
            demo
              ? demoOverview.totalAssets
              : index.files.length.toLocaleString()
          }
          note={
            demo
              ? "All asset libraries"
              : `${index.logicalAssets.length} logical assets resolved`
          }
          icon={Layers}
        />
        <Metric
          title="Source storage"
          value={demo ? demoOverview.storage : size(total)}
          note="Excludes Godot cache"
          icon={Database}
        />
        <Metric
          title="Potential savings"
          value={demo ? demoOverview.savings : size(savings)}
          note={
            demo
              ? "28.2% source reduction"
              : "Exact matches before reference review"
          }
          icon={Sparkles}
          highlight
        />
        <Metric
          title="Needs review"
          value={demo ? demoOverview.review : matches.length}
          note={demo ? "Duplicate candidates" : "Exact match groups"}
          icon={TriangleAlert}
        />
      </div>
      <div className="columns">
        <Panel
          title="Storage breakdown"
          action={<Jump onClick={() => go("All assets")}>View assets</Jump>}
        >
          <p className="muted">Source asset distribution</p>
          <div className="stack" aria-hidden>
            {amounts.map((bytes, i) => (
              <div
                key={labels[i]}
                style={{
                  width: `${chartTotal ? (bytes * 100) / chartTotal : 0}%`,
                  background: palette[i],
                }}
              />
            ))}
          </div>
          {labels.map((label, i) => (
            <div className="legend" key={label}>
              <i style={{ background: palette[i] }} />
              <span>{label}</span>
              <span>
                {demo ? demoOverview.storageLabels[i] : size(amounts[i])}
              </span>
            </div>
          ))}
        </Panel>
        <Panel title="Recommendations">
          <Recommendation
            icon={Sparkles}
            title="Optimise images"
            detail={
              demo ? "326 images can be reduced" : "Compare measured outputs"
            }
            value={demo ? demoOverview.recommendation.optimisation : undefined}
            onClick={() => go("Image optimiser")}
          />
          <Recommendation
            icon={Copy}
            title="Review duplicates"
            detail={
              demo ? "Exact and visual matches" : "Byte-identical source files"
            }
            value={demo ? demoOverview.review : String(matches.length)}
            onClick={() => go("Duplicates")}
          />
          <Recommendation
            icon={Archive}
            title="Review legacy assets"
            detail={
              demo
                ? "Superseded portrait sets"
                : "Requires Storybound resolution"
            }
            value={demo ? demoOverview.recommendation.legacy : undefined}
            onClick={() => go("Archive")}
          />
          <Recommendation
            icon={TriangleAlert}
            title={demo ? "Missing references" : "Inspect references"}
            detail={
              demo ? "Unresolved asset paths" : "Review resolver availability"
            }
            value={demo ? demoOverview.recommendation.references : undefined}
            onClick={() => go("References")}
          />
        </Panel>
      </div>
      <Panel
        title="Recently indexed assets"
        action={<Jump onClick={() => go("All assets")}>View all</Jump>}
      >
        <AssetTable files={recent} open={inspect} />
      </Panel>
      {demo && (
        <p className="muted">Example scan · Illustrative project data</p>
      )}
      {!demo && !project && (
        <Notice>
          Connect a Godot project in Settings or enable development fixtures to
          explore the workspace.
        </Notice>
      )}
      {index.warnings.length > 0 && (
        <Notice>
          <details>
            <summary>{index.warnings.length} index warnings</summary>
            <ul>
              {index.warnings.map((warning, i) => (
                <li key={i}>{warning}</li>
              ))}
            </ul>
          </details>
        </Notice>
      )}
    </>
  );
}
