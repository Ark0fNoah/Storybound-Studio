import { useState } from "react";
import { Folder, Save } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { native, saveSettings, type Settings as Values } from "../core/bridge";
import { Button, Field, Header, Notice, Panel, Badge } from "../ui/components";

const fields = [
  ["project", "Project directory"],
  ["godot", "Godot executable"],
  ["archive", "External archive directory"],
] as const;

//───────────────────────────────────────
// Function/feature: Configure persistent workspace and development mode
//───────────────────────────────────────
export function Settings({
  values,
  update,
  demo,
  setDemo,
  workspaceBusy,
}: {
  values: Values;
  update: (settings: Values) => void;
  demo: boolean;
  setDemo: (value: boolean) => void;
  workspaceBusy: boolean;
}) {
  const [draft, setDraft] = useState(values);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  //───────────────────────────────────────
  // Function/feature: Choose a native file or directory
  //───────────────────────────────────────
  async function pick(field: keyof Values) {
    try {
      const result = await open({
        directory: field !== "godot",
        multiple: false,
      });
      if (typeof result === "string")
        setDraft((previous) => ({ ...previous, [field]: result }));
    } catch (failure) {
      setMessage(String(failure));
      setError(true);
    }
  }

  //───────────────────────────────────────
  // Function/feature: Save validated project settings
  //───────────────────────────────────────
  async function save() {
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const saved = await saveSettings(draft);
      setDraft(saved);
      update(saved);
      setMessage("Settings saved.");
    } catch (failure) {
      setError(true);
      setMessage(String(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header
        title="Settings"
        description="Configure your local development workspace."
      />
      <Panel title="Project configuration">
        {fields.map(([field, label]) => (
          <Field label={label} key={field}>
            <span className="path-field">
              <input
                aria-label={label}
                value={draft[field]}
                onChange={(event) =>
                  setDraft({ ...draft, [field]: event.target.value })
                }
                disabled={workspaceBusy || busy || !native}
                placeholder="Not configured"
              />
              <Button
                icon={Folder}
                disabled={workspaceBusy || !native || busy}
                onClick={() => void pick(field)}
              >
                Browse
              </Button>
            </span>
          </Field>
        ))}
        {!native && (
          <Notice>
            Native browsing and Godot project validation are available in the
            desktop app.
          </Notice>
        )}
        {native && (
          <div className="toolbar inspector-actions">
            <Button
              primary
              icon={Save}
              disabled={workspaceBusy || busy}
              onClick={() => void save()}
            >
              {busy ? "Validating…" : "Save settings"}
            </Button>
          </div>
        )}
        {message && <Notice error={error}>{message}</Notice>}
      </Panel>
      <Panel title="Workspace mode">
        <label className="option">
          <input
            type="checkbox"
            checked={demo}
            onChange={(event) => setDemo(event.target.checked)}
          />{" "}
          Use labelled development fixtures
        </label>
        <Field label="Project operations">
          <Badge>Read-only</Badge>
        </Field>
        <Field label="Scan policy">
          Manual scan with incremental metadata cache
        </Field>
      </Panel>
    </>
  );
}

//───────────────────────────────────────
// Function/feature: Show development tokens and reusable components
//───────────────────────────────────────
export function DesignSystem() {
  const colors = [
    ["OneUp Black", "--oum-black"],
    ["OneUp Accent", "--oum-accent"],
    ["Accent Dark", "--oum-accent-dark"],
    ["Workspace", "--sb-bg"],
    ["Surface", "--sb-surface"],
    ["Elevated", "--sb-elevated"],
    ["Border", "--sb-border"],
    ["Primary text", "--sb-text"],
    ["Muted text", "--sb-muted"],
    ["Warning", "--sb-warning"],
    ["Error", "--sb-error"],
  ];
  return (
    <>
      <Header
        title="Design system"
        description="OneUpMotion brand tokens, adapted for a dark desktop application."
      />
      <Panel title="Colour palette">
        <div className="component-grid">
          {colors.map(([label, variable]) => (
            <div key={variable}>
              <div
                className="swatch"
                style={{ background: `var(${variable})` }}
              />
              <strong>{label}</strong>
              <p className="muted">
                {getComputedStyle(document.documentElement)
                  .getPropertyValue(variable)
                  .trim()}
              </p>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Typography & controls">
        <div className="eyebrow">
          <span className="mark" />
          Section label
        </div>
        <div className="big">
          Built for development<span className="mint">.</span>
        </div>
        <h2>Elms Sans · 900</h2>
        <p>Mona Sans · body text and controls.</p>
        <div className="toolbar">
          <Button primary>Primary action</Button>
          <Button>Secondary action</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="toolbar">
          {["Active", "Legacy", "Duplicate", "Missing", "Unknown"].map(
            (status) => (
              <Badge key={status}>{status}</Badge>
            ),
          )}
        </div>
        <Notice>Legacy assets can still be referenced.</Notice>
      </Panel>
    </>
  );
}
