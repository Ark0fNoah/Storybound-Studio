import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Image,
  Music,
  UserRound,
  Plus,
  Link2,
  Sparkles,
} from "lucide-react";
import { filterAssets, size, type Asset, type Category } from "../core/assets";
import { godot } from "../core/bridge";
import { expressions } from "../core/fixtures";
import {
  Badge,
  Button,
  Empty,
  Field,
  Header,
  Jump,
  Panel,
} from "../ui/components";

const pageSize = 60;

//───────────────────────────────────────
// Function/feature: Load bounded thumbnails only for visible cards
//───────────────────────────────────────
export function Art({
  asset,
  project = "",
}: {
  asset: Asset;
  project?: string;
}) {
  const [url, setUrl] = useState("");
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const Icon =
    asset.category === "Audio"
      ? Music
      : asset.category === "Character"
        ? UserRound
        : Image;
  useEffect(() => {
    if (!project || !element || !asset.width) return;
    let active = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void godot
        .thumbnail(project, asset.path)
        .then((value) => {
          if (active) setUrl(value);
        })
        .catch(() => undefined);
    });
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [asset, element, project]);
  return (
    <div
      ref={setElement}
      className={`art ${asset.status === "Legacy" ? "old" : asset.category === "Background" ? "land" : ""}`}
    >
      {url ? (
        <img src={url} alt={asset.name} />
      ) : (
        <>
          <Icon aria-hidden />
          <small>{asset.source ? "Preview placeholder" : "No preview"}</small>
        </>
      )}
    </div>
  );
}

//───────────────────────────────────────
// Function/feature: Display accessible asset rows and selection
//───────────────────────────────────────
export function AssetTable({
  files,
  open,
  selected,
  toggle,
}: {
  files: Asset[];
  open: (asset: Asset) => void;
  selected?: Set<string>;
  toggle?: (path: string) => void;
}) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {toggle && <th scope="col">Select</th>}
            <th scope="col">Asset / File</th>
            <th scope="col">Source</th>
            <th scope="col">Status</th>
            <th scope="col">Size</th>
            <th scope="col">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {files.map((asset) => {
            const Icon =
              asset.category === "Audio"
                ? Music
                : asset.category === "Character"
                  ? UserRound
                  : Image;
            const filename = asset.path.split("/").at(-1) ?? asset.name;
            return (
              <tr key={asset.path}>
                {toggle && (
                  <td>
                    <input
                      aria-label={`Select ${filename}`}
                      type="checkbox"
                      checked={selected?.has(asset.path) ?? false}
                      onChange={() => toggle(asset.path)}
                    />
                  </td>
                )}
                <td>
                  <button
                    className="file file-button"
                    onClick={() => open(asset)}
                  >
                    <span className="thumb">
                      <Icon aria-hidden />
                    </span>
                    <span>
                      {filename}
                      <small>{asset.category}</small>
                    </span>
                  </button>
                </td>
                <td>{asset.source ?? asset.kind}</td>
                <td>
                  <Badge>{asset.status ?? "Indexed"}</Badge>
                </td>
                <td>{size(asset.bytes)}</td>
                <td>
                  <button
                    className="link"
                    aria-label={`Inspect ${filename}`}
                    onClick={() => open(asset)}
                  >
                    <ArrowUpRight size={17} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!files.length && <Empty>No matching assets.</Empty>}
    </div>
  );
}

interface Props {
  title: string;
  category?: Category;
  files: Asset[];
  project: string;
  demo: boolean;
  query: string;
  setQuery: (query: string) => void;
  focus: Asset | null;
  open: (asset: Asset | null) => void;
  importAssets: () => void;
  references: () => void;
  optimise: () => void;
  queue: (assets: Asset[]) => void;
}

//───────────────────────────────────────
// Function/feature: Browse, filter, inspect and select asset files
//───────────────────────────────────────
export function Library({
  title,
  category,
  files,
  project,
  demo,
  query,
  setQuery,
  focus,
  open,
  importAssets,
  references,
  optimise,
  queue,
}: Props) {
  const [gallery, setGallery] = useState(!!category);
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("Name");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(new Set<string>());
  const found = filterAssets(files, query, category, filter, sort).filter(
    (asset) =>
      !(
        demo &&
        category === "Character" &&
        filter === "All" &&
        asset.status === "Legacy"
      ),
  );
  const last = Math.max(0, Math.ceil(found.length / pageSize) - 1);
  const current = Math.min(page, last);
  const visible = found.slice(current * pageSize, (current + 1) * pageSize);
  const selection = files.filter((asset) => selected.has(asset.path));
  const toggle = (path: string) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  return (
    <>
      <Header
        title={title}
        description={
          demo
            ? "Browse resolved assets across the shared and legacy systems."
            : "Browse the indexed Godot project files."
        }
        action={
          <Button primary icon={Plus} onClick={importAssets}>
            Import assets
          </Button>
        }
      />
      <div className="toolbar">
        <input
          className="search"
          aria-label="Search assets"
          placeholder="Search assets…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Filter by status or file type"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setPage(0);
          }}
        >
          {(demo
            ? ["All", "Active", "Legacy", "Duplicate", "Missing"]
            : [
                "All",
                "Active",
                "Potentially replaced legacy",
                "Missing",
                "Source",
                "Import settings",
                "Imported cache",
                "Generated",
                "Missing reference",
              ]
          ).map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          aria-label="Sort assets"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setPage(0);
          }}
        >
          <option>Name</option>
          <option>Largest</option>
          <option>Latest</option>
        </select>
        <div className="tabs compact">
          {["List", "Gallery"].map((view, index) => (
            <button
              key={view}
              className={`tab ${gallery === !!index ? "on" : ""}`}
              aria-pressed={gallery === !!index}
              onClick={() => setGallery(!!index)}
            >
              {view}
            </button>
          ))}
        </div>
        <span className="muted">{found.length} results</span>
        {!!selection.length && (
          <Button onClick={() => queue(selection)}>
            Queue review ({selection.length})
          </Button>
        )}
      </div>
      {gallery ? (
        <div className="gallery">
          {visible.map((asset) => (
            <div className="asset" key={asset.path}>
              <button className="asset-open" onClick={() => open(asset)}>
                <Art asset={asset} project={project} />
                <span className="assetbody">
                  <strong>{asset.name}</strong>
                  <span className="asset-description">
                    {asset.source ?? asset.kind}
                  </span>
                  <span className="assetfoot">
                    <Badge>{asset.status ?? "Indexed"}</Badge>
                    <span className="muted">{size(asset.bytes)}</span>
                  </span>
                </span>
              </button>
              <label className="asset-select">
                <input
                  type="checkbox"
                  checked={selected.has(asset.path)}
                  onChange={() => toggle(asset.path)}
                />{" "}
                Select {asset.path.split("/").at(-1)}
              </label>
            </div>
          ))}
          {!visible.length && <Empty>No matching assets.</Empty>}
        </div>
      ) : (
        <Panel title="Asset files">
          <AssetTable
            files={visible}
            open={open}
            selected={selected}
            toggle={toggle}
          />
        </Panel>
      )}
      {last > 0 && (
        <div className="toolbar">
          <Button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <span>
            Page {current + 1} of {last + 1}
          </span>
          <Button
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
      {!demo && (category === "Character" || category === "Background") && (
        <p className="muted">
          Storybound grouping preserves physical files while exposing their logical identities.
        </p>
      )}
      {focus && (
        <Panel
          title={focus.name}
          action={<Jump onClick={() => open(null)}>Close</Jump>}
        >
          <Field label="File path">
            <strong>{focus.path}</strong>
          </Field>
          <Field label="Source">
            <strong>{focus.source ?? focus.kind}</strong>
          </Field>
          <Field label="File size">
            <strong>{size(focus.bytes)}</strong>
          </Field>
          <Field label="Status">
            <Badge>{focus.status ?? "Indexed"}</Badge>
          </Field>
          {focus.logicalId && (
            <Field label="Logical asset">
              <strong>{focus.logicalId}</strong>
            </Field>
          )}
          {focus.referenceCount !== undefined && (
            <Field label="Observed references">
              <strong>{focus.referenceCount}</strong>
            </Field>
          )}
          {focus.width && (
            <Field label="Dimensions">
              <strong>
                {focus.width} × {focus.height}
              </strong>
            </Field>
          )}
          {!demo && focus.modified > 0 && (
            <Field label="Modified">
              <strong>{new Date(focus.modified).toLocaleString()}</strong>
            </Field>
          )}
          {demo && focus.category !== "Audio" && (
            <div className="exprs">
              {(focus.category === "Character"
                ? expressions
                : ["Day", "Evening", "Night"]
              ).map((variant) => (
                <span className="expr" key={variant}>
                  {variant}
                </span>
              ))}
            </div>
          )}
          <div className="toolbar inspector-actions">
            <Button icon={Link2} onClick={references}>
              References
            </Button>
            <Button icon={Sparkles} onClick={optimise}>
              Optimise
            </Button>
            <Button primary icon={Plus} onClick={() => queue([focus])}>
              Queue review
            </Button>
          </div>
        </Panel>
      )}
    </>
  );
}
