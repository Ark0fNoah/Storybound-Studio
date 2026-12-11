# Architecture

## Application boundaries

- `src/App.tsx` coordinates routing, session activity, index state and configuration. `src/ui` owns the app shell and reusable controls. `src/features` implements screen workflows.
- `src/core` defines asset and change models, navigation, demo fixtures, the native bridge and the standalone image worker. The browser's worker encodes one bounded candidate at a time and the UI releases preview object URLs on input changes.
- `src/styles/tokens.css` defines the brand tokens. Shared styles derived from the approved handoff live in `src/styles/app.css`.
- `src-tauri/src/main.rs` registers commands with one injected workspace state. Commands use background blocking tasks for filesystem, SQLite and thumbnail processing. The scanner serialises refreshes. The settings path validator and SQLite layer have no webview dependency.
- `src-tauri/src/scanner.rs` walks the selected root, skips links and version-control metadata, and gathers bytes, image dimensions when supported and SHA-256 for source files. The cache uses file length and high-resolution metadata fingerprints to reuse previous hash and dimension results. A refresh still walks the directory and replaces the snapshot in one transaction. File errors are recorded as warnings. A cached index can become stale after external edits. Metadata fingerprints can miss deliberately preserved timestamps on some filesystems.
- A physical file uses a project-relative path. Logical assets use separate stable IDs and may reference multiple physical paths. The generic scanner returns physical files. Storybound resolution will provide logical identities and dependencies after an audit.
- Native thumbnails are downscaled PNG data URLs requested when cards enter the viewport. The interface pages large results and reuses thumbnails while cards stay mounted. Persistent thumbnail caching, scan cancellation and a paged native query API are pending. Full index metadata currently crosses the native bridge in a single response.
- The queue records source, destination, observed fingerprint and status. Dry run identifies overlapping paths and leaves unresolved plans in review. Archive/import execution, revalidation against disk, snapshot manifests, native Godot import and post-apply checks remain pending.

## Filesystem constraints

Only the configured, validated project root is indexed or previewed. Project files are opened read-only. The native candidate writer accepts only bounded recognised image outputs and creates a fresh file under the system temporary directory. Settings and SQLite snapshots are written under app-local storage. The standalone analyser does not estimate runtime VRAM, Godot-generated cache size or install size from compressed source bytes.
