import type { ReactNode } from "react";
import { Folder, Search } from "lucide-react";
import { groups, type Page } from "../core/navigation";

interface Props {
  page: Page;
  go: (page: Page) => void;
  demo: boolean;
  showDesign: boolean;
  project: string;
  busy: boolean;
  queue: number;
  query: string;
  search: (value: string) => void;
  children: ReactNode;
}

//───────────────────────────────────────
// Function/feature: Render workspace chrome and global search
//───────────────────────────────────────
export function Shell({
  page,
  go,
  demo,
  showDesign,
  project,
  busy,
  queue,
  query,
  search,
  children,
}: Props) {
  const connection = demo
    ? "Demo workspace"
    : project
      ? "Godot project connected"
      : "No project connected";
  return (
    <>
      <header className="header">
        <button className="brand brand-button" onClick={() => go("Overview")}>
          <span className="logo">
            <span className="mark" />
          </span>
          <span>
            Storybound<small>STUDIO</small>
          </span>
        </button>
        <div className="header-tools">
          <label className="global-search">
            <Search size={15} aria-hidden />
            <input
              className="search"
              aria-label="Global asset search"
              placeholder="Search assets…"
              value={query}
              onChange={(event) => search(event.target.value)}
            />
          </label>
          <button className="connection" onClick={() => go("Settings")}>
            <span className={`dot${demo || project ? "" : " offline"}`} />
            {connection}
          </button>
        </div>
      </header>
      <div className="shell">
        <aside className="side">
          <button
            className="project project-button"
            onClick={() => go("Settings")}
            title="Project configuration"
          >
            <span className="projecticon">
              <Folder aria-hidden />
            </span>
            <span className="projecttext">
              <strong>
                {demo
                  ? "Storybound"
                  : project.split(/[\\/]/).filter(Boolean).at(-1) ||
                    "Local workspace"}
              </strong>
              <small>
                {demo || project ? "Godot workspace" : "Connect a project"}
              </small>
            </span>
          </button>
          <nav className="navigation" aria-label="Workspace navigation">
            {groups.map(([group, entries]) => (
              <div
                key={group}
                className={group === "Application" ? "bottom" : undefined}
              >
                <div className="navgroup">{group}</div>
                {entries.map(
                  ([name, Icon]) =>
                    (showDesign || name !== "Design system") && (
                      <button
                        key={name}
                        title={name}
                        aria-label={name}
                        aria-current={page === name ? "page" : undefined}
                        className={`nav${page === name ? " active" : ""}`}
                        onClick={() => go(name)}
                      >
                        <Icon aria-hidden />
                        <span className="label">{name}</span>
                        {name === "Change queue" && queue > 0 && (
                          <span className="counter">{queue}</span>
                        )}
                      </button>
                    ),
                )}
              </div>
            ))}
          </nav>
        </aside>
        <main className="main" id="main">
          {children}
        </main>
      </div>
      <footer className="footer">
        <span>
          <span className="mint">●</span> Local workspace ·{" "}
          {busy ? "Scanning" : demo ? "Development fixtures" : "Read-only"}
        </span>
        <span>Godot integration · Project files unchanged</span>
      </footer>
    </>
  );
}
