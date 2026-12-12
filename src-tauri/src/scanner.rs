use crate::{
    database::Cache,
    model::{Asset, Result},
    paths::asset_path,
};
use image::ImageReader;
use sha2::{Digest, Sha256};
use std::{
    fs::{File, Metadata},
    io::{self, BufReader},
    path::Path,
    time::UNIX_EPOCH,
};
use walkdir::WalkDir;

//───────────────────────────────────────
// Function/feature: Classify Godot files by role before extension
//───────────────────────────────────────
pub fn classify(path: &str) -> (&'static str, &'static str) {
    if path.starts_with(".godot/imported/") {
        return ("Imported cache", "Other");
    }
    if path.starts_with(".godot/") {
        return ("Generated", "Other");
    }
    if path.ends_with(".import") {
        return ("Import settings", "Other");
    }
    let extension = Path::new(path)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    let category = match extension.as_str() {
        "png" | "webp" | "jpg" | "jpeg" | "bmp" | "svg" | "gif" | "tga" | "exr" => "Image",
        "ogg" | "wav" | "mp3" | "flac" | "opus" => "Audio",
        _ => "Other",
    };
    ("Source", category)
}

//───────────────────────────────────────
// Function/feature: Fingerprint file metadata for incremental reuse
//───────────────────────────────────────
fn fingerprint(metadata: &Metadata) -> Option<(String, u64)> {
    let modified = metadata.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    let created = metadata
        .created()
        .ok()
        .and_then(|value| value.duration_since(UNIX_EPOCH).ok());
    #[cfg(unix)]
    let platform = {
        use std::os::unix::fs::MetadataExt;
        format!(
            "{}:{}:{}:{}",
            metadata.dev(),
            metadata.ino(),
            metadata.ctime(),
            metadata.ctime_nsec()
        )
    };
    #[cfg(not(unix))]
    let platform = "";
    Some((
        format!(
            "{}:{}:{created:?}:{platform}",
            metadata.len(),
            modified.as_nanos()
        ),
        modified.as_millis() as u64,
    ))
}

//───────────────────────────────────────
// Function/feature: Read file metadata, dimensions and source content hash
//───────────────────────────────────────
fn inspect(root: &Path, relative: &str, previous: &Cache) -> Result<(String, Asset)> {
    let path = asset_path(root, relative)?;
    let file = File::open(&path)?;
    let metadata = file.metadata()?;
    let signature = fingerprint(&metadata);
    if let (Some((current, _)), Some((prior, asset))) = (&signature, previous.get(relative)) {
        if current == prior {
            return Ok((prior.clone(), asset.clone()));
        }
    }
    let (kind, category) = classify(relative);
    let dimensions = if category == "Image" {
        ImageReader::new(BufReader::new(&file))
            .with_guessed_format()
            .ok()
            .and_then(|reader| reader.into_dimensions().ok())
    } else {
        None
    };
    let hash = if kind == "Source" {
        use std::io::{Seek, SeekFrom};
        let mut reader = BufReader::new(file);
        reader.seek(SeekFrom::Start(0))?;
        let mut hasher = Sha256::new();
        let bytes = io::copy(&mut reader, &mut hasher)?;
        if bytes != metadata.len() || fingerprint(&reader.get_ref().metadata()?) != signature {
            return Err("File changed during scan. Rescan to index it.".into());
        }
        Some(format!("{:x}", hasher.finalize()))
    } else {
        None
    };
    let (signature, modified) = signature.unwrap_or_default();
    Ok((
        signature,
        Asset {
            path: relative.into(),
            name: path
                .file_name()
                .and_then(|value| value.to_str())
                .ok_or("Invalid Unicode filename")?
                .into(),
            category: category.into(),
            kind: kind.into(),
            bytes: metadata.len(),
            modified,
            hash,
            width: dimensions.map(|value| value.0),
            height: dimensions.map(|value| value.1),
            status: None,
            source: None,
            logical_id: None,
            reference_count: None,
        },
    ))
}

//───────────────────────────────────────
// Function/feature: Walk project files without following symlinks
//───────────────────────────────────────
pub fn scan(root: &Path, previous: &Cache) -> (Cache, Vec<String>) {
    let mut files = Cache::new();
    let mut warnings = Vec::new();
    for entry in WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| {
            entry.depth() == 0
                || !matches!(entry.file_name().to_str(), Some(".git" | ".hg" | ".svn"))
        })
    {
        let entry = match entry {
            Ok(entry) => entry,
            Err(error) => {
                warnings.push(error.to_string());
                continue;
            }
        };
        if !entry.file_type().is_file() {
            continue;
        }
        let Ok(relative) = entry.path().strip_prefix(root) else {
            continue;
        };
        let Some(relative) = relative.to_str() else {
            warnings.push("Skipped a path with invalid Unicode.".into());
            continue;
        };
        #[cfg(windows)]
        let relative = &relative.replace('\\', "/");
        match inspect(root, relative, previous) {
            Ok(value) => {
                files.insert(relative.to_string(), value);
            }
            Err(error) => warnings.push(format!("{relative}: {error}")),
        }
    }
    (files, warnings)
}

//───────────────────────────────────────
// Function/feature: Verify file roles and repeatable exact hashing
//───────────────────────────────────────
#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn classifies_godot_artifacts() {
        assert_eq!(classify(".godot/imported/example.ctex").0, "Imported cache");
        assert_eq!(classify(".godot/editor/example.cfg").0, "Generated");
        assert_eq!(classify("art/example.png.import").0, "Import settings");
        assert_eq!(classify("art/example.PNG"), ("Source", "Image"));
        assert_eq!(classify("audio/example.ogg"), ("Source", "Audio"));
    }

    #[test]
    fn hashes_duplicates_and_refreshes_removed_paths() {
        let root = tempfile::tempdir().unwrap();
        fs::write(root.path().join("first.txt"), "same").unwrap();
        fs::write(root.path().join("second.txt"), "same").unwrap();
        fs::write(root.path().join("first.txt.import"), "same").unwrap();
        let (files, warnings) = scan(root.path(), &Cache::new());
        assert!(warnings.is_empty(), "scanner warnings: {warnings:?}");
        assert_eq!(files["first.txt"].1.hash, files["second.txt"].1.hash);
        assert!(files["first.txt.import"].1.hash.is_none());
        assert_eq!(files["first.txt"].1.bytes, 4);
        fs::remove_file(root.path().join("second.txt")).unwrap();
        fs::write(root.path().join("first.txt"), "updated").unwrap();
        let (updated, _) = scan(root.path(), &files);
        assert!(!updated.contains_key("second.txt"));
        assert_ne!(files["first.txt"].1.hash, updated["first.txt"].1.hash);
    }
}
