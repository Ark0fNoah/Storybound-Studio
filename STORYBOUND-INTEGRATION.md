# Storybound integration

The Storybound game source was unavailable in the selected workspace. The Studio checkout was empty at task start. The HTML reference shows fictional assets, counts and paths. No resolution rules or game schemas were inferred from them.

## Available now

The generic Godot adapter detects a project via a regular `project.godot` file. It classifies original files, `.import` configuration, `.godot/imported` content and other `.godot` generated files. It does not interpret Godot managers or reproduce import files. The separate `StoryboundAdapter` describes logical resolution, reference evidence and change validation. Its methods remain unimplemented until the game is available.

## Read-only audit checklist

- Identify real shared character and background library declarations, story-local assets and legacy definitions.
- Track how outfits, expressions, locations and background variations are resolved. Record precedence, aliases, defaults, dynamic paths and fallback behavior.
- Trace direct and indirect references through story JSON, library data, scenes, scripts and configuration. Verify paths against actual managers and existing debug tools.
- Compare reused files, byte-identical copies, replaced legacy files and missing assets against observed runtime resolution.
- Prefer calling an existing resolver or reusing its verified model across a small Godot bridge. Resolve manager references at the entry point and inject them.
- Build fixtures from the verified schemas and test both legacy and modern systems, fallback, missing variants and unresolved dynamic references.

Before enabling project writes, verify the import workflow using the appropriate Godot executable version on disposable project copies. Coordinate with an active editor. Test exact plan previews, no overlapping destinations, recovery copies outside the project, rollback, reference checks and import verification. Storage savings and zero known references cannot establish that a source file is safe to remove.
