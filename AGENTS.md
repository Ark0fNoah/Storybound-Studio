# Storybound Studio development instructions

- Keep Tauri 2, strict React/TypeScript, SQLite, Rust and local CSS tokens. Keep Vite browser development runnable without Tauri.
- Preserve the approved OneUpMotion charcoal and mint identity. Use shared primitives and local fonts. Keep Design system development-only.
- Keep Storybound authoritative. Treat SQLite asset data as a rebuildable cache. Maintain logical identities separately from file paths. Use labelled fixtures only in demo mode.
- Scan projects read-only. Exclude symbolic links and isolate Godot source, settings, imported cache and generated files. Never fabricate Storybound schemas, reference rules or Godot-generated resources.
- Keep project writes, archive, rollback and import execution gated on tested recovery snapshots, path and reference validation, overlap and stale-plan checks, and post-operation verification. A legacy or zero-known-reference file may still be active.
- Keep callbacks focused, guard getters, resolve guarded managers once at the entry point, and inject references through module boundaries.
- Add an appropriate language comment header above new named functions and feature sections:
  ```
  //───────────────────────────────────────
  // Function/feature: Description
  //───────────────────────────────────────
  ```
- Run `npm test` and `npm run build` for frontend changes. For native changes also run `cargo test --manifest-path src-tauri/Cargo.toml` on a host with Tauri prerequisites.
