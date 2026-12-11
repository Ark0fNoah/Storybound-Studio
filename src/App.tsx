import { useEffect, useState } from "react";
import {
  emptyIndex,
  type Asset,
  type Category,
  type Index,
} from "./core/assets";
import {
  defaults,
  godot,
  native,
  readSettings,
  type Settings as Values,
} from "./core/bridge";
import { demoActivity, demoIndex } from "./core/fixtures";
import { currentPage, type Page } from "./core/navigation";
import type { Plan } from "./core/queue";
import { Library } from "./features/Library";
import { Optimiser } from "./features/Optimiser";
import { Overview } from "./features/Overview";
import {
  Activity,
  ArchiveScreen,
  ChangeQueue,
  Duplicates,
  ImportScreen,
  References,
  type Entry,
} from "./features/Review";
import { DesignSystem, Settings } from "./features/Settings";
import { Notice } from "./ui/components";
import { Shell } from "./ui/Shell";

const showDesign = import.meta.env.DEV;
const categoryByPage: Partial<Record<Page, Category>> = {
  Characters: "Character",
  Backgrounds: "Background",
  Audio: "Audio",
};
const libraries: Page[] = ["All assets", "Characters", "Backgrounds", "Audio"];
const fixturePlans: Plan[] = [
  "Review portrait optimisation",
  "Compare legacy portrait set",
  "Review duplicate background",
].map((label, index) => ({
  id: `fixture-${index}`,
  label,
  source: demoIndex.files[[0, 1, 5][index]].path,
  status: "Requires review",
}));

//───────────────────────────────────────
// Function/feature: Coordinate navigation, index state and session activity
//───────────────────────────────────────
export function App() {
  const [page, setPage] = useState(() => currentPage(showDesign));
  const [demo, setDemo] = useState(
    () =>
      localStorage.getItem("storybound.demo") === "true" ||
      (!native &&
        showDesign &&
        localStorage.getItem("storybound.demo") === null),
  );
  const [projectIndex, setProjectIndex] = useState<Index>(emptyIndex);
  const [settings, setSettings] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<Asset | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [demoPlans, setDemoPlans] = useState(fixturePlans);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [exampleEntries, setExampleEntries] = useState(demoActivity);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const index = demo ? demoIndex : projectIndex;
  const queue = demo ? demoPlans : plans;
  const setQueue = demo ? setDemoPlans : setPlans;
  const activity = demo ? exampleEntries : entries;
  const setActivity = demo ? setExampleEntries : setEntries;

  useEffect(() => {
    const onHash = () => {
      setPage(currentPage(showDesign));
      setFocus(null);
      setQuery("");
      setGlobalQuery("");
    };
    window.addEventListener("popstate", onHash);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("popstate", onHash);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void readSettings()
      .then(async (saved) => {
        if (!active) return;
        setSettings(saved);
        if (saved.project && native) {
          const cached = await godot.cached(saved.project);
          if (active) setProjectIndex(cached);
        }
      })
      .catch((failure) => {
        if (active) setError(String(failure));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  //───────────────────────────────────────
  // Function/feature: Navigate while preserving an explicitly chosen asset
  //───────────────────────────────────────
  function go(next: Page, asset: Asset | null = null) {
    if (next !== page)
      history.pushState(
        null,
        "",
        "#" + next.toLowerCase().replaceAll(" ", "-"),
      );
    setPage(next);
    setFocus(asset);
    setQuery("");
    setGlobalQuery("");
    window.scrollTo(0, 0);
  }

  //───────────────────────────────────────
  // Function/feature: Refresh fixtures or scan the selected Godot project
  //───────────────────────────────────────
  async function scan() {
    if (busy || (!demo && !settings.project)) return;
    setError("");
    if (demo) {
      setExampleEntries((previous) => [
        {
          title: "Example scan refreshed",
          detail: "Development fixtures loaded",
        },
        ...previous,
      ]);
      return;
    }
    setBusy(true);
    try {
      const updated = await godot.scan(settings.project);
      setProjectIndex(updated);
      setFocus(null);
      setEntries((previous) => [
        {
          title: "Project scan completed",
          detail: `${updated.files.length} files · ${updated.warnings.length} warnings`,
        },
        ...previous,
      ]);
    } catch (failure) {
      setError(String(failure));
      setEntries((previous) => [
        { title: "Project scan failed", detail: String(failure) },
        ...previous,
      ]);
    } finally {
      setBusy(false);
    }
  }

  //───────────────────────────────────────
  // Function/feature: Add review plans without changing project files
  //───────────────────────────────────────
  function stage(newPlans: Plan[]) {
    setQueue((previous) => [...previous, ...newPlans]);
    setActivity((previous) => [
      {
        title: "Review staged",
        detail: `${newPlans.length} operations queued`,
      },
      ...previous,
    ]);
    go("Change queue");
  }

  //───────────────────────────────────────
  // Function/feature: Stage asset reviews and capture index fingerprints
  //───────────────────────────────────────
  function review(files: Asset[]) {
    stage(
      files.map((file) => ({
        id: crypto.randomUUID(),
        source: file.path,
        label: `Review ${file.name}`,
        status: "Pending",
        fingerprint: file.hash ?? `${file.bytes}:${file.modified}`,
      })),
    );
  }

  //───────────────────────────────────────
  // Function/feature: Switch fixture scope without mixing project state
  //───────────────────────────────────────
  function switchDemo(value: boolean) {
    localStorage.setItem("storybound.demo", String(value));
    setDemo(value);
    setFocus(null);
  }

  //───────────────────────────────────────
  // Function/feature: Clear stale project data when changing the workspace root
  //───────────────────────────────────────
  function updateSettings(next: Values) {
    if (next.project !== settings.project) {
      setProjectIndex(emptyIndex);
      setPlans([]);
      setFocus(null);
      setError("");
      if (next.project) {
        setBusy(true);
        void godot
          .cached(next.project)
          .then(setProjectIndex)
          .catch((failure) => setError(String(failure)))
          .finally(() => setBusy(false));
      }
    }
    setSettings(next);
    if (next.project) switchDemo(false);
  }

  const inspect = (asset: Asset) => go("All assets", asset);
  return (
    <Shell
      page={page}
      go={go}
      demo={demo}
      showDesign={showDesign}
      project={settings.project}
      busy={busy}
      queue={queue.length}
      query={globalQuery}
      search={(value) => {
        if (page !== "All assets") go("All assets");
        setGlobalQuery(value);
        setQuery(value);
      }}
    >
      {!ready && (
        <Notice>
          <progress aria-label="Loading workspace" /> Loading workspace…
        </Notice>
      )}
      {busy && (
        <Notice>
          <progress aria-label="Indexing files" /> Index operation in progress…
        </Notice>
      )}
      {error && <Notice error>{error}</Notice>}
      {page === "Overview" && (
        <Overview
          index={index}
          demo={demo}
          busy={busy}
          project={settings.project}
          scan={() => void scan()}
          go={go}
          inspect={inspect}
        />
      )}
      {libraries.includes(page) && (
        <Library
          key={`${page}:${demo}:${settings.project}`}
          title={page}
          category={categoryByPage[page]}
          files={index.files}
          project={demo ? "" : settings.project}
          demo={demo}
          query={query}
          setQuery={setQuery}
          focus={focus}
          open={setFocus}
          importAssets={() => go("Import assets")}
          references={() => go("References", focus)}
          optimise={() => go("Image optimiser")}
          queue={review}
        />
      )}
      {page === "Image optimiser" && <Optimiser />}
      {page === "Duplicates" && (
        <Duplicates
          key={String(demo)}
          files={index.files}
          demo={demo}
          project={demo ? "" : settings.project}
          busy={busy}
          scan={() => void scan()}
          inspect={inspect}
          reference={(asset) => go("References", asset)}
          queue={review}
        />
      )}
      {page === "References" && (
        <References
          files={index.files}
          focus={focus}
          setFocus={setFocus}
          demo={demo}
          inspect={inspect}
        />
      )}
      {page === "Import assets" && <ImportScreen queue={stage} />}
      {page === "Archive" && (
        <ArchiveScreen
          files={index.files}
          demo={demo}
          inspect={inspect}
          settings={() => go("Settings")}
        />
      )}
      {page === "Change queue" && (
        <ChangeQueue
          key={String(demo)}
          plans={queue}
          remove={(ids) =>
            setQueue((previous) => previous.filter((plan) => !ids.has(plan.id)))
          }
          log={(entry) => setActivity((previous) => [entry, ...previous])}
        />
      )}
      {page === "Activity" && (
        <Activity entries={activity} go={() => go("Overview")} />
      )}
      {page === "Settings" && ready && (
        <Settings
          key={settings.project}
          values={settings}
          update={updateSettings}
          demo={demo}
          setDemo={switchDemo}
          workspaceBusy={busy}
        />
      )}
      {page === "Design system" && showDesign && <DesignSystem />}
    </Shell>
  );
}
