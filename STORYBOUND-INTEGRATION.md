# Storybound integration

## Verified against the local Storybound project

This adapter was audited read-only against the current local Godot project on 11 December 2026. It does not write to the game project, invoke Godot, regenerate imports, or change Storybound JSON. Project-specific local paths and source assets are intentionally not recorded in this repository.

The project contains 10 installed stories, 120 GDScript files, 406 JSON files and 1,453 Godot `.import` files. Story definitions use the legacy linked-node chapter format: `chapters[].nodes` is a dictionary keyed by node ID, with `start_node`, `next`, choice options and branch destinations. Studio keeps those JSON files as evidence only; it does not rewrite them.

## Authoritative registries and layout

| Concern | Runtime source | Studio treatment |
| --- | --- | --- |
| Dynamic asset catalog | `assets/dynamic/asset_catalog.json` | Stable asset IDs, `path_index`, `asset_aliases`, source paths, checksums and per-story dependency data. |
| Shared backgrounds and audio | `assets/story_asset_library.json` | Shared library assets; story maps may override an ID. |
| Global portrait library | `assets/character_library.json` and `assets/character_library/<character>/<outfit>/<expression>.*` | Shared portrait characters, grouped by character/outfit/expression. |
| Story-local portraits | `assets/characters/<story>/<character>/<expression>.*` | Retained as physical, story-specific files even when no longer selected by a linked library character. |
| Backgrounds | `assets/backgrounds/library/*` and story-specific subtrees | Grouped by registered background IDs; variants remain distinct physical files. |
| Audio | `assets/audio/{music,ambience,sfx,voices}` | Classified by audio channel. Voice manifests can add approved recordings as dependencies. |
| Godot outputs | `*.import` and `.godot/**` | Shown separately as import settings, imported cache or generated files, never treated as source media. |

Story-local character entries may name `library_character_id`. `StoryRepository._with_library_characters` then adds a transient `library_outfits` map and forces `portrait_mode = "expression_images"`. The story retains local name, role and relationship data; the library supplies only portrait artwork.

## Verified resolver precedence

`scripts/assets/asset_manager.gd` is the authoritative physical resolver. `AssetManager.asset_id_for` accepts a stable catalog ID first, then `asset_aliases`, then `path_index` (with slash normalisation). `AssetManager.resolve_path` applies this order:

1. The referenced/catalogued bundled `source_path` when `ResourceLoader` or `FileAccess` finds it.
2. The verified user cache file for the catalog asset ID, validated by the catalog checksum.
3. For an image reference only, a sibling format in this order: PNG → JPG/JPEG/WebP; JPG → PNG/JPEG/WebP; JPEG → PNG/JPG/WebP; WebP → PNG/JPG/JPEG. For each sibling, Storybound again prefers a bundled file, then its verified catalog cache.
4. An empty result (unresolved).

`StoryRepository._asset_reference_exists` uses the same file and image-sibling behavior during validation, then accepts a catalog mapping. `scripts/main.gd::resolve_story_expression` resolves character/story expression aliases, checks the selected portrait through that resolver, then falls back to a supported expression. Background rendering reads the current story’s merged `backgrounds` entry; the value may be a direct path or an object with `path`.

This means a filename match alone never establishes that a legacy asset is inactive. A catalog alias, format sibling, cache entry, expression alias, library outfit, generated manifest dependency or runtime fallback can still select it.

## Story and asset merging

`scripts/stories/story_repository.gd` loads a `.story.json` by merging shared background/audio mappings, attaching transient library outfits for linked characters, loading supported external interaction JSON, then validating the resolved result.

`scripts/assets/asset_manifest_builder.gd` builds the dynamic catalog without modifying story data. It registers source media roots, maps every story asset declaration, scans each chapter node and branch, resolves background/audio IDs through unchanged maps, applies expression aliases and linked-library outfits, records approved voice manifests, and creates a bounded initial dependency window. Studio therefore consumes the generated catalog rather than inferring active state from file naming.

## Studio adapter behavior

The native scan now reads the registries above after the generic, read-only file scan:

- Every physical file remains an index row, including legacy portraits and Godot-generated resources.
- Catalog dependencies and direct registered `res://` paths add observed reference counts.
- Catalog IDs are used as logical identities whenever available; uncatalogued character, background and audio paths receive stable path-derived logical IDs.
- Shared-library, story-specific and generic Godot origin labels are surfaced without moving files.
- Missing direct resources and catalog-reported missing assets appear as virtual **Missing** rows; no file is created for them.
- A local portrait folder belonging to a story character with `library_character_id` is marked **Potentially replaced legacy** only when it is not observed as active. It remains visible in All assets, Duplicates and Archive review and is never called safe to delete.
- Logical groups are stored alongside the rebuildable SQLite index. SQLite remains a cache, not a Storybound source of truth.

The adapter deliberately does not make claims about opaque dynamically constructed paths, runtime save recovery, user cache contents or engine remaps that cannot be verified from project files. Those stay review-only. Archive execution and all project writes remain disabled.

## Relevant implementation files

- Storybound: `scripts/assets/asset_manager.gd`, `scripts/assets/asset_manifest_builder.gd`, `scripts/stories/story_repository.gd`, `scripts/characters/character_library.gd`, `scripts/dialogue/story_runtime.gd`, `scripts/main.gd`, and the Storybound test suite.
- Studio: `src-tauri/src/storybound.rs`, `src-tauri/src/scanner.rs`, `src-tauri/src/database.rs`, `src-tauri/src/main.rs`, `src/core/assets.ts`, and the library/review screens.

## Performance and safety notes

The generic scanner reuses hashes and image dimensions when its metadata fingerprint is unchanged. The Storybound enrichment reads only bounded registry JSON and does not load full-resolution images. Thumbnails remain on-demand. Scan execution is backgrounded, serialised and read-only; cancellation, persistent thumbnail caching and paged bridge queries remain future work.

Before enabling any future change queue execution, retain the current requirements: a verified resolver bridge or equivalent engine test, a recovery copy outside the project, fresh reference validation, stale-plan detection, no overlapping destinations, Godot import verification and a rollback test on a disposable project copy.
