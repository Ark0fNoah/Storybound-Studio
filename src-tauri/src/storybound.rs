use crate::model::{Asset, LogicalAsset};
use serde_json::Value;
use std::{
    collections::{BTreeMap, BTreeSet, HashMap, HashSet},
    fs,
    path::Path,
};
use walkdir::WalkDir;

const CATALOG_PATH: &str = "assets/dynamic/asset_catalog.json";

//───────────────────────────────────────
// Function/feature: Enrich a generic Godot scan from verified Storybound registries
//───────────────────────────────────────
pub fn enrich(root: &Path, files: &mut Vec<Asset>, warnings: &mut Vec<String>) -> Vec<LogicalAsset> {
    let Some(catalog) = read_json(&root.join(CATALOG_PATH), warnings) else {
        warnings.push("Storybound catalog was not available; showing the generic Godot index.".into());
        return Vec::new();
    };

    let assets = catalog
        .get("assets")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let paths = catalog
        .get("path_index")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let aliases = catalog
        .get("asset_aliases")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();

    let mut references: HashMap<String, u32> = HashMap::new();
    let asset_ids: HashSet<&str> = assets.keys().map(String::as_str).collect();
    collect_catalog_ids(catalog.get("stories").unwrap_or(&Value::Null), &asset_ids, &mut references);

    let mut direct_paths = BTreeSet::new();
    let mut legacy_prefixes = Vec::new();
    for entry in WalkDir::new(root.join("stories")).follow_links(false).into_iter().flatten() {
        if !entry.file_type().is_file() || !entry.file_name().to_string_lossy().ends_with(".story.json") {
            continue;
        }
        if let Some(story) = read_json(entry.path(), warnings) {
            collect_res_paths(&story, &mut direct_paths);
            collect_library_legacy_prefixes(&story, &mut legacy_prefixes);
        }
    }
    for path in ["assets/story_asset_library.json", "assets/character_library.json"] {
        if let Some(value) = read_json(&root.join(path), warnings) {
            collect_res_paths(&value, &mut direct_paths);
        }
    }

    let mut source_for_path = HashMap::new();
    for (id, asset) in &assets {
        if let Some(path) = asset.get("source_path").and_then(Value::as_str) {
            source_for_path.insert(normalize_res_path(path), id.clone());
        }
    }
    for (path, id) in &paths {
        if let Some(id) = id.as_str() {
            source_for_path.entry(normalize_res_path(path)).or_insert_with(|| id.into());
        }
    }
    for (alias, id) in &aliases {
        if let Some(id) = id.as_str() {
            if let Some(asset) = assets.get(id) {
                if let Some(path) = asset.get("source_path").and_then(Value::as_str) {
                    source_for_path.entry(normalize_res_path(alias)).or_insert_with(|| id.into());
                    source_for_path.entry(normalize_res_path(path)).or_insert_with(|| id.into());
                }
            }
        }
    }

    let mut physical_paths = HashSet::new();
    for file in files.iter_mut() {
        physical_paths.insert(file.path.clone());
        let logical_id = source_for_path.get(&file.path).cloned();
        let direct_count = direct_paths
            .iter()
            .filter(|path| normalize_res_path(path) == file.path)
            .count() as u32;
        let catalog_count = logical_id
            .as_ref()
            .and_then(|id| references.get(id))
            .copied()
            .unwrap_or_default();
        let reference_count = direct_count.saturating_add(catalog_count);
        let (category, source) = storybound_role(&file.path, &file.category);
        file.category = category.into();
        file.source = source.map(str::to_string);
        file.logical_id = logical_id.or_else(|| logical_id_for_path(&file.path));
        file.reference_count = (reference_count > 0).then_some(reference_count);
        if file.kind == "Source" {
            file.status = if reference_count > 0 {
                Some("Active".into())
            } else if legacy_prefixes.iter().any(|prefix| file.path.starts_with(prefix)) {
                Some("Potentially replaced legacy".into())
            } else {
                Some("Indexed".into())
            };
        }
    }

    let mut unresolved = BTreeSet::new();
    for path in direct_paths {
        let relative = normalize_res_path(&path);
        if !relative.is_empty() && !physical_paths.contains(&relative) {
            unresolved.insert(relative);
        }
    }
    for problem in catalog.get("problems").and_then(Value::as_array).into_iter().flatten() {
        if let Some(path) = problem.as_str().and_then(|item| item.strip_prefix("Referenced asset is missing: ")) {
            unresolved.insert(normalize_res_path(path));
        }
    }
    for path in unresolved {
        let (category, source) = storybound_role(&path, "Other");
        files.push(Asset {
            name: Path::new(&path).file_name().and_then(|name| name.to_str()).unwrap_or("Missing asset").into(),
            path: path.clone(),
            category: category.into(),
            kind: "Missing reference".into(),
            bytes: 0,
            modified: 0,
            hash: None,
            width: None,
            height: None,
            status: Some("Missing".into()),
            source: source.map(str::to_string).or(Some("Storybound reference".into())),
            logical_id: source_for_path.get(&path).cloned().or_else(|| logical_id_for_path(&path)),
            reference_count: Some(1),
        });
    }
    files.sort_by(|left, right| left.path.cmp(&right.path));
    logical_assets(files)
}

//───────────────────────────────────────
// Function/feature: Read one JSON registry without making a read-only scan fail
//───────────────────────────────────────
fn read_json(path: &Path, warnings: &mut Vec<String>) -> Option<Value> {
    match fs::read_to_string(path).ok().and_then(|text| serde_json::from_str(&text).ok()) {
        Some(value) => Some(value),
        None => {
            warnings.push(format!("Could not read Storybound registry {}.", path.display()));
            None
        }
    }
}

//───────────────────────────────────────
// Function/feature: Count manifest dependency IDs without treating catalog roots as active
//───────────────────────────────────────
fn collect_catalog_ids(value: &Value, known: &HashSet<&str>, result: &mut HashMap<String, u32>) {
    match value {
        Value::String(value) if known.contains(value.as_str()) => {
            *result.entry(value.clone()).or_default() += 1;
        }
        Value::Array(values) => values.iter().for_each(|item| collect_catalog_ids(item, known, result)),
        Value::Object(values) => values.values().for_each(|item| collect_catalog_ids(item, known, result)),
        _ => {}
    }
}

//───────────────────────────────────────
// Function/feature: Collect direct resource paths from Storybound JSON maps and nodes
//───────────────────────────────────────
fn collect_res_paths(value: &Value, result: &mut BTreeSet<String>) {
    match value {
        Value::String(value) if value.starts_with("res://") => {
            result.insert(value.clone());
        }
        Value::Array(values) => values.iter().for_each(|item| collect_res_paths(item, result)),
        Value::Object(values) => values.values().for_each(|item| collect_res_paths(item, result)),
        _ => {}
    }
}

//───────────────────────────────────────
// Function/feature: Identify local portrait folders superseded by a linked library character
//───────────────────────────────────────
fn collect_library_legacy_prefixes(story: &Value, result: &mut Vec<String>) {
    let Some(story_id) = story.get("id").and_then(Value::as_str) else { return };
    let Some(characters) = story.get("characters").and_then(Value::as_object) else { return };
    for (id, character) in characters {
        if character.get("library_character_id").and_then(Value::as_str).is_some_and(|value| !value.is_empty()) {
            result.push(format!("assets/characters/{story_id}/{id}/"));
        }
    }
}

//───────────────────────────────────────
// Function/feature: Assign Storybound ownership and gallery category from established roots
//───────────────────────────────────────
fn storybound_role<'a>(path: &str, fallback: &'a str) -> (&'a str, Option<&'static str>) {
    if path.starts_with("assets/character_library/") || path.starts_with("character_assets/") {
        ("Character", Some("Shared library"))
    } else if path.starts_with("assets/characters/") {
        ("Character", Some("Story-specific"))
    } else if path.starts_with("assets/backgrounds/library/") {
        ("Background", Some("Shared library"))
    } else if path.starts_with("assets/backgrounds/") {
        ("Background", Some("Story-specific"))
    } else if path.starts_with("assets/audio/") {
        ("Audio", Some("Shared library"))
    } else {
        (fallback, None)
    }
}

//───────────────────────────────────────
// Function/feature: Preserve catalog IDs, then provide useful stable fallbacks for uncatalogued files
//───────────────────────────────────────
fn logical_id_for_path(path: &str) -> Option<String> {
    let stem = Path::new(path).file_stem()?.to_str()?;
    if path.starts_with("assets/characters/") || path.starts_with("assets/character_library/") {
        Some(format!("character:{path}"))
    } else if path.starts_with("assets/backgrounds/") {
        Some(format!("background:{stem}"))
    } else if path.starts_with("assets/audio/") {
        Some(format!("audio:{stem}"))
    } else {
        None
    }
}

fn normalize_res_path(path: &str) -> String {
    path.trim_start_matches("res://").replace('\\', "/")
}

//───────────────────────────────────────
// Function/feature: Group all physical and virtual rows by their non-destructive logical identity
//───────────────────────────────────────
fn logical_assets(files: &[Asset]) -> Vec<LogicalAsset> {
    let mut groups: BTreeMap<String, Vec<&Asset>> = BTreeMap::new();
    for file in files {
        let id = file.logical_id.clone().unwrap_or_else(|| format!("file:{}", file.path));
        groups.entry(id).or_default().push(file);
    }
    groups
        .into_iter()
        .map(|(id, items)| {
            let representative = items[0];
            LogicalAsset {
                name: representative.name.clone(),
                file_paths: items.into_iter().map(|item| item.path.clone()).collect(),
                id,
                category: Some(representative.category.clone()),
                source: representative.source.clone(),
                status: representative.status.clone(),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn asset(path: &str) -> Asset {
        Asset {
            path: path.into(),
            name: Path::new(path).file_name().unwrap().to_string_lossy().into(),
            category: "Image".into(),
            kind: "Source".into(),
            bytes: 1,
            modified: 0,
            hash: Some("test".into()),
            width: None,
            height: None,
            status: None,
            source: None,
            logical_id: None,
            reference_count: None,
        }
    }

    #[test]
    fn classifies_storybound_roots_without_claiming_unrelated_files() {
        assert_eq!(storybound_role("assets/characters/story/ava/neutral.png", "Image"), ("Character", Some("Story-specific")));
        assert_eq!(storybound_role("assets/backgrounds/library/cafe_day.webp", "Image"), ("Background", Some("Shared library")));
        assert_eq!(storybound_role("notes/readme.txt", "Other"), ("Other", None));
    }

    #[test]
    fn normalizes_only_the_godot_resource_prefix() {
        assert_eq!(normalize_res_path("res://assets/example.png"), "assets/example.png");
        assert_eq!(normalize_res_path("assets/example.png"), "assets/example.png");
    }

    #[test]
    fn enriches_catalogue_references_without_hiding_legacy_physical_files() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        fs::create_dir_all(root.join("assets/dynamic")).unwrap();
        fs::create_dir_all(root.join("assets/characters/demo/ava")).unwrap();
        fs::create_dir_all(root.join("stories/demo")).unwrap();
        fs::write(root.join("assets/characters/demo/ava/neutral.png"), "x").unwrap();
        fs::write(
            root.join(CATALOG_PATH),
            r#"{
              "assets":{"ava_neutral":{"source_path":"res://assets/characters/demo/ava/neutral.png"}},
              "path_index":{"res://assets/characters/demo/ava/neutral.png":"ava_neutral"},
              "asset_aliases":{},
              "stories":{"demo":{"starting":["ava_neutral"]}},
              "problems":["Referenced asset is missing: res://assets/audio/missing.mp3"]
            }"#,
        )
        .unwrap();
        fs::write(
            root.join("stories/demo/demo.story.json"),
            r#"{"id":"demo","characters":{"ava":{"library_character_id":"ava_library"}}}"#,
        )
        .unwrap();
        let mut files = vec![asset("assets/characters/demo/ava/neutral.png")];
        let mut warnings = Vec::new();

        let logical = enrich(root, &mut files, &mut warnings);

        let active = files.iter().find(|item| item.path.ends_with("neutral.png")).unwrap();
        assert_eq!(active.category, "Character");
        assert_eq!(active.source.as_deref(), Some("Story-specific"));
        assert_eq!(active.status.as_deref(), Some("Active"));
        assert_eq!(active.logical_id.as_deref(), Some("ava_neutral"));
        assert_eq!(active.reference_count, Some(1));
        assert!(files.iter().any(|item| item.status.as_deref() == Some("Missing")));
        assert_eq!(logical.len(), 2);
    }
}
