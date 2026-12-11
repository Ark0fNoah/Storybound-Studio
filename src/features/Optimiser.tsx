import { useEffect, useRef, useState } from "react";
import { Database, Download, Image, Sparkles, Upload } from "lucide-react";
import { size } from "../core/assets";
import { desktop, native } from "../core/bridge";
import {
  savings,
  type Candidate,
  type OptimisationOptions,
} from "../core/optimisation";
import { Button, Field, Header, Metric, Notice, Panel } from "../ui/components";

const presets = ["Lossless", "Balanced", "Storage saver"] as const;
const formats = {
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/jpeg": "JPEG",
} as const;

//───────────────────────────────────────
// Function/feature: Manage object URLs for image comparison
//───────────────────────────────────────
function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const value = URL.createObjectURL(blob);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [blob]);
  return url;
}

//───────────────────────────────────────
// Function/feature: Stage and compare standalone encoded images
//───────────────────────────────────────
export function Optimiser() {
  const [file, setFile] = useState<File>();
  const [profile, setProfile] = useState<(typeof presets)[number]>("Balanced");
  const [format, setFormat] =
    useState<OptimisationOptions["format"]>("image/webp");
  const [quality, setQuality] = useState(82);
  const [edge, setEdge] = useState(0);
  const [candidate, setCandidate] = useState<Candidate>();
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const worker = useRef<Worker | null>(null);
  const originalUrl = useObjectUrl(file);
  const candidateUrl = useObjectUrl(candidate?.blob);
  const measured =
    file && candidate ? savings(file.size, candidate.blob.size) : undefined;
  useEffect(() => () => worker.current?.terminate(), []);

  //───────────────────────────────────────
  // Function/feature: Invalidate previous output when inputs change
  //───────────────────────────────────────
  function reset() {
    worker.current?.terminate();
    worker.current = null;
    setCandidate(undefined);
    setBusy(false);
    setOutput("");
    setError("");
  }

  //───────────────────────────────────────
  // Function/feature: Validate and stage a local image
  //───────────────────────────────────────
  function choose(next?: File) {
    if (!next) return;
    reset();
    if (!Object.hasOwn(formats, next.type) || next.size > 64 * 1024 * 1024) {
      setFile(undefined);
      setError("Choose a PNG, JPEG or WebP image up to 64 MiB.");
      return;
    }
    setFile(next);
  }

  //───────────────────────────────────────
  // Function/feature: Generate a preview using a dedicated worker
  //───────────────────────────────────────
  function generate() {
    if (!file) return;
    reset();
    try {
      const encoder = new Worker(
        new URL("../core/optimise.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = encoder;
      setBusy(true);
      const finish = () => {
        encoder.terminate();
        worker.current = null;
        setBusy(false);
      };
      encoder.onmessage = (
        event: MessageEvent<Candidate | { error: string }>,
      ) => {
        if ("error" in event.data) setError(event.data.error);
        else setCandidate(event.data);
        finish();
      };
      encoder.onerror = () => {
        setError("Image encoding failed in this webview.");
        finish();
      };
      encoder.postMessage({
        file,
        options: { format, quality: quality / 100, edge },
      });
    } catch (failure) {
      setError(String(failure));
      setBusy(false);
    }
  }

  //───────────────────────────────────────
  // Function/feature: Save a uniquely named native temporary candidate
  //───────────────────────────────────────
  async function saveTemporary() {
    if (!candidate) return;
    setBusy(true);
    try {
      const path = await desktop<string>("write_candidate", {
        bytes: [...new Uint8Array(await candidate.blob.arrayBuffer())],
        mime: candidate.blob.type,
      });
      setOutput(path);
    } catch (failure) {
      setError(String(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header
        title="Image optimiser"
        description="Reduce source storage while protecting visual quality."
        action={
          <Button
            primary
            icon={Sparkles}
            disabled={!file || busy}
            onClick={generate}
          >
            {busy ? "Working…" : "Generate preview"}
          </Button>
        }
      />
      <div className="tabs">
        {presets.map((item) => (
          <button
            key={item}
            className={`tab ${profile === item ? "on" : ""}`}
            aria-pressed={profile === item}
            disabled={busy}
            onClick={() => {
              reset();
              setProfile(item);
              setFormat(item === "Lossless" ? "image/png" : "image/webp");
              setQuality(item === "Storage saver" ? 65 : 82);
              setEdge(item === "Storage saver" ? 1920 : 0);
            }}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="metrics">
        <Metric
          title="Selected images"
          value={file ? 1 : 0}
          note="Standalone workspace"
          icon={Image}
        />
        <Metric
          title="Original size"
          value={file ? size(file.size) : "—"}
          note="Source file"
          icon={Database}
        />
        <Metric
          title="Optimised size"
          value={candidate ? size(candidate.blob.size) : "—"}
          note="Measured output"
          icon={Database}
        />
        <Metric
          title="Source savings"
          value={measured ? size(measured.bytes) : "—"}
          note={
            measured
              ? `${measured.percent.toFixed(1)}% reduction`
              : "Generate a preview to measure"
          }
          icon={Sparkles}
          highlight
        />
      </div>
      <div className="columns">
        <Panel title="Optimisation settings">
          <Field label="Output format">
            <select
              aria-label="Output format"
              disabled={busy}
              value={format}
              onChange={(event) => {
                reset();
                setFormat(event.target.value as OptimisationOptions["format"]);
              }}
            >
              {Object.entries(formats).map(([type, label]) => (
                <option value={type} key={type}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Quality">
            <input
              aria-label="Quality"
              type="range"
              min="1"
              max="100"
              value={quality}
              disabled={busy || format === "image/png"}
              onChange={(event) => {
                reset();
                setQuality(Number(event.target.value));
              }}
            />
            <strong>
              {format === "image/png" ? "Lossless" : quality + "%"}
            </strong>
          </Field>
          <Field label="Maximum edge">
            <select
              aria-label="Maximum edge"
              value={edge}
              disabled={busy}
              onChange={(event) => {
                reset();
                setEdge(Number(event.target.value));
              }}
            >
              <option value="0">Original dimensions</option>
              {[3840, 2560, 1920, 1280, 720].map((value) => (
                <option key={value} value={value}>
                  {value} px
                </option>
              ))}
            </select>
          </Field>
          <p className="muted">
            PNG and WebP preserve alpha. Resizing preserves aspect ratio.
          </p>
        </Panel>
        <Panel title="Size comparison">
          <Field label="Original source file">
            <strong>{file ? size(file.size) : "—"}</strong>
          </Field>
          <div className="bar">
            <b
              style={{
                width: file ? "100%" : "0%",
                background: "var(--sb-chart-other)",
              }}
            />
          </div>
          <Field label="After optimisation">
            <strong>{candidate ? size(candidate.blob.size) : "—"}</strong>
          </Field>
          <div className="bar">
            <b
              style={{
                width:
                  candidate && file
                    ? `${Math.min(100, (candidate.blob.size * 100) / file.size)}%`
                    : "0%",
              }}
            />
          </div>
          <Notice>
            Source size is measured independently from Godot import cache,
            export size and runtime texture memory.
          </Notice>
        </Panel>
      </div>
      <Panel title="Standalone optimiser">
        <label
          className="drop file-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!busy) choose(event.dataTransfer.files[0]);
          }}
        >
          <Upload aria-hidden />
          <strong>{file?.name ?? "Drop or choose an image"}</strong>
          <span className="muted">PNG · JPEG · WebP</span>
          <input
            aria-label="Choose image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {busy && <progress aria-label="Processing image" />}
        {error && <Notice error>{error}</Notice>}
        {candidate && (
          <>
            <div className="columns comparison">
              <figure>
                <img src={originalUrl} alt="Original image" />
                <figcaption>
                  Original · {candidate.originalWidth} ×{" "}
                  {candidate.originalHeight}
                </figcaption>
              </figure>
              <figure>
                <img src={candidateUrl} alt="Optimised image" />
                <figcaption>
                  Optimised · {candidate.width} × {candidate.height}
                </figcaption>
              </figure>
            </div>
            <div className="toolbar">
              {native ? (
                <Button
                  disabled={busy}
                  icon={Download}
                  onClick={() => void saveTemporary()}
                >
                  Save temporary output
                </Button>
              ) : (
                <a
                  className="btn download"
                  href={candidateUrl}
                  download={`candidate.${formats[candidate.blob.type as keyof typeof formats].toLowerCase()}`}
                >
                  <Download size={15} /> Download candidate
                </a>
              )}
            </div>
            {output && <Notice>Saved temporary candidate at {output}</Notice>}
          </>
        )}
      </Panel>
    </>
  );
}
