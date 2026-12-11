import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

//───────────────────────────────────────
// Function/feature: Shared controls and panel primitives
//───────────────────────────────────────
export function Button({
  primary,
  icon: Icon,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <button
      type="button"
      className={`btn${primary ? " primary" : ""}`}
      {...props}
    >
      {Icon && <Icon aria-hidden />}
      {children}
    </button>
  );
}
//───────────────────────────────────────
// Function/feature: Render a compact navigation action
//───────────────────────────────────────
export function Jump({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="link" onClick={onClick}>
      {children} <ArrowUpRight size={13} aria-hidden />
    </button>
  );
}
//───────────────────────────────────────
// Function/feature: Render a consistent screen heading
//───────────────────────────────────────
export function Header({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="pagehead">
      <div>
        <div className="eyebrow">
          <span className="mark" />
          Asset management
        </div>
        <h1>
          {title}
          <span className="mint">.</span>
        </h1>
        <p className="muted">{description}</p>
      </div>
      {action}
    </div>
  );
}
//───────────────────────────────────────
// Function/feature: Group related content and controls
//───────────────────────────────────────
export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
//───────────────────────────────────────
// Function/feature: Display a labelled workspace metric
//───────────────────────────────────────
export function Metric({
  title,
  value,
  note,
  icon: Icon,
  highlight,
}: {
  title: string;
  value: ReactNode;
  note: string;
  icon: LucideIcon;
  highlight?: boolean;
}) {
  return (
    <section className={`metric${highlight ? " highlight" : ""}`}>
      <div className="name">
        <Icon aria-hidden />
        {title}
      </div>
      <div className="big">{value}</div>
      <div className="note">{note}</div>
    </section>
  );
}
//───────────────────────────────────────
// Function/feature: Map statuses to accessible visual treatments
//───────────────────────────────────────
export function Badge({ children }: { children: string }) {
  const tone = ["Active", "Shared", "Validated"].includes(children)
    ? "green"
    : ["Legacy", "Duplicate", "Requires review", "Blocked"].includes(children)
      ? "warn"
      : ["Missing", "Failed"].includes(children)
        ? "red"
        : "";
  return <span className={`status ${tone}`}>{children}</span>;
}
//───────────────────────────────────────
// Function/feature: Expose status and error feedback
//───────────────────────────────────────
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice${error ? " error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
//───────────────────────────────────────
// Function/feature: Display an empty state
//───────────────────────────────────────
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
//───────────────────────────────────────
// Function/feature: Align a setting label and its value
//───────────────────────────────────────
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="kv">
      <span>{label}</span>
      {children}
    </div>
  );
}
//───────────────────────────────────────
// Function/feature: Render a navigable recommendation
//───────────────────────────────────────
export function Recommendation({
  icon: Icon,
  title,
  detail,
  value,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button className="rec" onClick={onClick}>
      <span className="recicon">
        <Icon aria-hidden />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      <span className="right mint">{value}</span>
    </button>
  );
}
