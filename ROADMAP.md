# Roadmap

## Initial foundation

- All 14 development screens in a standalone browser shell and Tauri desktop scaffold.
- Persistent configuration, generic read-only Godot scanning, SQLite cache, exact duplicate groups, bounded thumbnails and storage statistics.
- Labelled demo data, asset filters and sorting, list/gallery, inspector, multi-selection and preview-only queue.
- Standalone image encoder with measured source comparison and temporary desktop candidates.
- TypeScript tests, Rust scanner and path tests, and Windows build instructions.

## Phase 2 integration

- Audited the current Storybound project read-only and documented its shared assets, story-local assets, portrait library, dynamic catalog, aliases, generated resources and physical resolution precedence in `STORYBOUND-INTEGRATION.md`.
- Added a read-only Storybound-aware index enrichment pass. It keeps physical files separate from logical catalog identities, surfaces missing references, preserves potentially replaced legacy portraits for review and persists logical groups in the rebuildable SQLite cache.

## Pending verification and integration

- Compile and package on Windows 11, then smoke-test native commands with a disposable Godot project.
- Add durable queue and activity history, paged native results, background progress and cancellation, and persistent thumbnails.
- Add decoded pixel duplicate analysis and separate perceptual comparisons.
- Build project-aware optimisation plans and external recovery snapshots. Verify conflict and stale-plan checks, rollback and native Godot import before enabling writes.
- Add future story, audio, playtesting, translation and release modules through the existing application shell.
