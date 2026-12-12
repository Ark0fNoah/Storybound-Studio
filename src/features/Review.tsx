import { useState } from "react";
import {
  Archive,
  Check,
  Copy,
  History,
  Image,
  Layers,
  Link2,
  Sparkles,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { duplicateGroups, size, type Asset } from "../core/assets";
import { demoDuplicates } from "../core/fixtures";
import { previewPlans, type Plan } from "../core/queue";
import { Art, AssetTable } from "./Library";
import {
  Badge,
  Button,
  Empty,
  Field,
  Header,
  Jump,
  Metric,
  Notice,
  Panel,
  Recommendation,
} from "../ui/components";

export interface Entry {
  title: string;
  detail: string;
}

//───────────────────────────────────────
// Function/feature: Review exact matches without modifying source files
//───────────────────────────────────────
export function Duplicates({
  files,
  demo,
  project,
  busy,
  scan,
  inspect,
  queue,
  reference,
}: {
  files: Asset[];
  demo: boolean;
  project: string;
  busy: boolean;
  scan: () => void;
  inspect: (asset: Asset) => void;
  queue: (assets: Asset[]) => void;
  reference: (asset: Asset) => void;
}) {
  const [ignored, setIgnored] = useState(new Set<string>());
  const groups = duplicateGroups(files);
  const [groupIndex, setGroupIndex] = useState(0);
  const activeGroup = Math.min(groupIndex, Math.max(0, groups.length - 1));
  const group = groups[activeGroup];
  const key = group?.[0].path;
  const potential = groups.reduce(
    (sum, items) => sum + items[0].bytes * (items.length - 1),
    0,
  );
  return (
    <>
      <Header
        title="Duplicate detection"
        description="Review matching source files and legacy candidates."
        action={
          <Button
            primary
            icon={Copy}
            disabled={busy || !(project || demo)}
            onClick={scan}
          >
            Run analysis
          </Button>
        }
      />
      <div className="metrics">
        <Metric
          title="Exact matches"
          value={demo ? demoDuplicates.exact : groups.length}
          note="Identical content"
          icon={Copy}
        />
        <Metric
          title="Visual matches"
          value={demo ? demoDuplicates.visual : "—"}
          note={demo ? "Require review" : "Analysis pending"}
          icon={Image}
        />
        <Metric
          title="Legacy candidates"
          value={demo ? demoDuplicates.legacy : "—"}
          note={demo ? "Potentially replaced" : "Requires resolver"}
          icon={Archive}
        />
        <Metric
          title="Potential savings"
          value={demo ? demoDuplicates.savings : size(potential)}
          note="Before verification"
          icon={Sparkles}
          highlight
        />
      </div>
      <Panel title="Exact match groups">
        {group && key ? (
          <>
            <div className="toolbar">
              <select
                aria-label="Duplicate group"
                value={activeGroup}
                onChange={(event) => setGroupIndex(Number(event.target.value))}
              >
                {groups.map((items, index) => (
                  <option value={index} key={items[0].path}>
                    {items[0].name} · {items.length} files
                  </option>
                ))}
              </select>
            </div>
            {ignored.has(key) ? (
              <Notice>
                Marked to keep all in this session.{" "}
                <Jump
                  onClick={() =>
                    setIgnored(
                      new Set([...ignored].filter((path) => path !== key)),
                    )
                  }
                >
                  Undo
                </Jump>
              </Notice>
            ) : (
              <>
                <div className="columns">
                  {group.slice(0, 2).map((asset) => (
                    <div className="asset" key={asset.path}>
                      <Art asset={asset} project={project} />
                      <div className="assetbody">
                        <strong>{asset.path.split("/").at(-1)}</strong>
                        <p>
                          {asset.source ?? asset.kind} · {size(asset.bytes)}
                        </p>
                        <Badge>Duplicate</Badge>
                      </div>
                    </div>
                  ))}
                </div>
                <Notice>
                  Identical bytes can belong to separately referenced resources.
                  Validate references before planning an archive.
                </Notice>
                <div className="toolbar inspector-actions">
                  <Button
                    onClick={() => setIgnored(new Set([...ignored, key]))}
                  >
                    Keep all
                  </Button>
                  <Button icon={Link2} onClick={() => reference(group[0])}>
                    Inspect references
                  </Button>
                  <Button primary icon={Archive} onClick={() => queue(group)}>
                    Queue archive review
                  </Button>
                </div>
                <AssetTable files={group.slice(0, 60)} open={inspect} />
                {group.length > 60 && (
                  <p className="muted">
                    Showing the first 60 files. Search All assets to inspect the
                    full inventory.
                  </p>
                )}
              </>
            )}
          </>
        ) : (
          <Empty>No exact source file groups are indexed.</Empty>
        )}
      </Panel>
      {(demo || files.some((file) => file.status === "Potentially replaced legacy")) && (
        <Panel title="Other candidates">
          <AssetTable
            files={files.filter(
              (file) =>
                file.status === "Legacy" ||
                file.status === "Potentially replaced legacy",
            )}
            open={inspect}
          />
        </Panel>
      )}
    </>
  );
}

//───────────────────────────────────────
// Function/feature: Surface reference availability and archive review
//───────────────────────────────────────
export function References({
  files,
  focus,
  setFocus,
  demo,
  inspect,
}: {
  files: Asset[];
  focus: Asset | null;
  setFocus: (asset: Asset | null) => void;
  demo: boolean;
  inspect: (asset: Asset) => void;
}) {
  const [query, setQuery] = useState("");
  const asset = focus ?? files[0];
  const displayed = files
    .filter((file) => file.path.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 60);
  if (asset && !displayed.includes(asset)) displayed.unshift(asset);
  return (
    <>
      <Header
        title="Reference explorer"
        description="Inspect how Storybound resolves and uses each asset."
      />
      <Panel title="Asset references">
        {asset ? (
          <>
            <div className="toolbar">
              <input
                aria-label="Find reference asset"
                placeholder="Find asset by path…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select
                aria-label="Reference asset"
                value={asset.path}
                onChange={(event) =>
                  setFocus(
                    files.find((file) => file.path === event.target.value) ??
                      null,
                  )
                }
              >
                {displayed.map((file) => (
                  <option key={file.path} value={file.path}>
                    {file.path}
                  </option>
                ))}
              </select>
            </div>
            <div className="reference-tree">
              <strong>{asset.path}</strong>
              <div className="tree">
                <p className="mint">{asset.source ?? asset.kind}</p>
                <p>
                  {demo
                    ? "Example story, chapter and library dependencies"
                    : `${asset.referenceCount ?? 0} observed Storybound reference${asset.referenceCount === 1 ? "" : "s"}`}
                </p>
                <p className="muted">
                  {demo
                    ? "Development fixtures · illustrative dependencies"
                    : "Catalog IDs, aliases and direct resource paths are indexed read-only. Dynamic runtime-only paths remain review-only."}
                </p>
              </div>
            </div>
          </>
        ) : (
          <Empty>Index assets to select a resource.</Empty>
        )}
        <Notice>
          Reference validation is required before any asset can be moved.
        </Notice>
      </Panel>
      <Panel title="Unresolved assets">
        <AssetTable
          files={files.filter((file) => file.status === "Missing")}
          open={inspect}
        />
      </Panel>
    </>
  );
}

//───────────────────────────────────────
// Function/feature: Display archive readiness and review candidates
//───────────────────────────────────────
export function ArchiveScreen({
  demo,
  files,
  inspect,
  settings,
}: {
  demo: boolean;
  files: Asset[];
  inspect: (asset: Asset) => void;
  settings: () => void;
}) {
  return (
    <>
      <Header
        title="Legacy & archive"
        description="Review replaced assets and manage recovery copies."
      />
      <Panel title="Legacy candidates">
        <AssetTable
          files={files.filter(
            (file) =>
              file.status === "Legacy" ||
              file.status === "Duplicate" ||
              file.status === "Potentially replaced legacy",
          )}
          open={inspect}
        />
        <Notice>
          Legacy assets may still be resolved through dynamic paths and
          fallbacks. Archive and restore require verified references and
          recovery snapshots.
        </Notice>
      </Panel>
      <Panel
        title="External archive"
        action={<Jump onClick={settings}>Configure directory</Jump>}
      >
        <Empty>No recovery snapshots are recorded.</Empty>
      </Panel>
    </>
  );
}

//───────────────────────────────────────
// Function/feature: Stage import metadata for manual review
//───────────────────────────────────────
export function ImportScreen({ queue }: { queue: (plans: Plan[]) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState("Character portraits");
  const [destination, setDestination] = useState("Shared library");
  const [optimise, setOptimise] = useState(false);
  const [duplicates, setDuplicates] = useState(true);
  return (
    <>
      <Header
        title="Import assets"
        description="Stage files for classification and destination review."
      />
      <Panel title="New import">
        <Field label="Asset type">
          <select
            aria-label="Asset type"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {["Character portraits", "Backgrounds", "Audio", "Other"].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </Field>
        <Field label="Destination intent">
          <select
            aria-label="Destination intent"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option>Shared library</option>
            <option>Story-specific</option>
          </select>
        </Field>
        <label
          className="drop file-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            setFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <Upload aria-hidden />
          <strong>Drop or choose files</strong>
          <span className="muted">
            {files.length
              ? `${files.length} files · ${size(files.reduce((sum, file) => sum + file.size, 0))}`
              : "Stage local metadata"}
          </span>
          <input
            aria-label="Choose import files"
            type="file"
            multiple
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
        </label>
        <label className="option">
          <input
            type="checkbox"
            checked={optimise}
            onChange={(event) => setOptimise(event.target.checked)}
          />{" "}
          Request optimisation review
        </label>
        <label className="option">
          <input
            type="checkbox"
            checked={duplicates}
            onChange={(event) => setDuplicates(event.target.checked)}
          />{" "}
          Request duplicate and naming review
        </label>
        <Notice>
          Destination paths and native Godot import require a verified project
          adapter.
        </Notice>
        <Button
          primary
          icon={Upload}
          disabled={!files.length}
          onClick={() =>
            queue(
              files.map((file) => ({
                id: crypto.randomUUID(),
                label: `Import ${file.name} · ${category} / ${destination}${optimise ? " · optimise" : ""}${duplicates ? " · check conflicts" : ""}`,
                source: file.name,
                fingerprint: `${file.size}:${file.lastModified}`,
                status: "Requires review",
              })),
            )
          }
        >
          Stage import review
        </Button>
      </Panel>
    </>
  );
}

//───────────────────────────────────────
// Function/feature: Build a dry-run preview for selected plans
//───────────────────────────────────────
export function ChangeQueue({
  plans,
  remove,
  log,
}: {
  plans: Plan[];
  remove: (ids: Set<string>) => void;
  log: (entry: Entry) => void;
}) {
  const [excluded, setExcluded] = useState(new Set<string>());
  const [preview, setPreview] = useState<ReturnType<typeof previewPlans>>([]);
  const selected = plans.filter((plan) => !excluded.has(plan.id));
  return (
    <>
      <Header
        title="Change queue"
        description="Review planned modifications before changing the project."
      />
      <div className="metrics">
        <Metric
          title="Selected"
          value={selected.length}
          note="Operations"
          icon={Check}
        />
        <Metric
          title="Pending review"
          value={plans.length}
          note="All operations"
          icon={Layers}
        />
        <Metric
          title="Potential savings"
          value="—"
          note="Requires verified plans"
          icon={Sparkles}
          highlight
        />
        <Metric
          title="Safety"
          value="Dry run"
          note="Preview only"
          icon={TriangleAlert}
        />
      </div>
      <Panel title="Pending operations">
        {!plans.length && <Empty>No changes are staged.</Empty>}
        {plans.map((plan) => (
          <label className="option" key={plan.id}>
            <input
              type="checkbox"
              checked={!excluded.has(plan.id)}
              onChange={(event) => {
                setPreview([]);
                setExcluded((previous) => {
                  const next = new Set(previous);
                  if (event.target.checked) next.delete(plan.id);
                  else next.add(plan.id);
                  return next;
                });
              }}
            />
            <span>
              <strong>{plan.label}</strong>
              <small>{plan.source}</small>
            </span>
            <Badge>{plan.status}</Badge>
          </label>
        ))}
        <Notice>
          Applying changes requires reference validation, recovery snapshots and
          rollback.
        </Notice>
        <div className="toolbar">
          <Button
            icon={Layers}
            disabled={!selected.length}
            onClick={() => {
              const result = previewPlans(selected);
              setPreview(result);
              log({
                title: "Dry run reviewed",
                detail: `${result.length} operations · ${result.filter((item) => item.conflict).length} overlaps`,
              });
            }}
          >
            Preview changes
          </Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              remove(new Set(selected.map((plan) => plan.id)));
              setPreview([]);
            }}
          >
            Remove from queue
          </Button>
          <Button primary icon={Check} disabled>
            Apply changes
          </Button>
        </div>
      </Panel>
      {!!preview.length && (
        <Panel title="Dry-run preview">
          {preview.map((plan) => (
            <Field label={plan.source} key={plan.id}>
              <span>
                {plan.destination ?? "Destination unresolved"}{" "}
                {plan.conflict && "· overlapping paths"}
              </span>
              <Badge>{plan.status}</Badge>
            </Field>
          ))}
        </Panel>
      )}
    </>
  );
}

//───────────────────────────────────────
// Function/feature: List recorded session events
//───────────────────────────────────────
export function Activity({
  entries,
  go,
}: {
  entries: Entry[];
  go: () => void;
}) {
  return (
    <>
      <Header
        title="Activity history"
        description="Review development operations and recovery snapshots."
      />
      <Panel title="Recent activity">
        {entries.length ? (
          entries.map((entry, i) => (
            <Recommendation
              key={i}
              icon={History}
              title={entry.title}
              detail={entry.detail}
              onClick={go}
            />
          ))
        ) : (
          <Empty>No activity in this session.</Empty>
        )}
      </Panel>
    </>
  );
}
