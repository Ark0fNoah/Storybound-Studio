use crate::model::{Result, Settings};
use std::path::{Component, Path, PathBuf};

//───────────────────────────────────────
// Function/feature: Require a canonical directory with a Godot project marker
//───────────────────────────────────────
pub fn project_root(path: &str) -> Result<PathBuf> {
    let path = Path::new(path);
    if !path.is_absolute() {
        return Err("Project directory must be absolute.".into());
    }
    let root = path
        .canonicalize()
        .map_err(|_| "Project directory is unavailable.")?;
    let marker = root.join("project.godot");
    if !root.is_dir()
        || !marker
            .symlink_metadata()
            .is_ok_and(|value| value.file_type().is_file())
    {
        return Err("Project directory must contain project.godot.".into());
    }
    Ok(root)
}

//───────────────────────────────────────
// Function/feature: Validate path types and require archive separation
//───────────────────────────────────────
pub fn validate_settings(mut settings: Settings) -> Result<Settings> {
    let project = if settings.project.is_empty() {
        None
    } else {
        Some(project_root(&settings.project)?)
    };
    if let Some(path) = &project {
        settings.project = path
            .to_str()
            .ok_or("Project directory is not valid Unicode.")?
            .into();
    }
    if !settings.godot.is_empty() {
        let path = configured_path(&settings.godot, false)?;
        settings.godot = path
            .to_str()
            .ok_or("Godot path is not valid Unicode.")?
            .into();
    }
    if !settings.archive.is_empty() {
        let path = configured_path(&settings.archive, true)?;
        if project.as_ref().is_some_and(|root| path.starts_with(root)) {
            return Err("Archive directory must be outside the project.".into());
        }
        settings.archive = path
            .to_str()
            .ok_or("Archive path is not valid Unicode.")?
            .into();
    }
    Ok(settings)
}

//───────────────────────────────────────
// Function/feature: Check an existing absolute file or directory
//───────────────────────────────────────
fn configured_path(path: &str, directory: bool) -> Result<PathBuf> {
    let path = Path::new(path);
    if !path.is_absolute() {
        return Err("Configured paths must be absolute.".into());
    }
    let path = path.canonicalize()?;
    if (directory && !path.is_dir()) || (!directory && !path.is_file()) {
        return Err("Path is not the expected file or directory.".into());
    }
    Ok(path)
}

//───────────────────────────────────────
// Function/feature: Resolve an in-project path and rule out traversal
//───────────────────────────────────────
pub fn asset_path(root: &Path, relative: &str) -> Result<PathBuf> {
    let root = root.canonicalize()?;
    let path = Path::new(relative);
    if path.as_os_str().is_empty()
        || path
            .components()
            .any(|entry| !matches!(entry, Component::Normal(_)))
    {
        return Err("Invalid project-relative asset path.".into());
    }
    let mut resolved = root.clone();
    for component in path.components() {
        resolved.push(component.as_os_str());
        if resolved.symlink_metadata()?.file_type().is_symlink() {
            return Err("Symbolic links are excluded from the project index.".into());
        }
    }
    let path = resolved.canonicalize()?;
    if !path.starts_with(&root) || !path.is_file() {
        return Err("Asset is outside the project or is not a file.".into());
    }
    Ok(path)
}

//───────────────────────────────────────
// Function/feature: Test invalid paths, marker detection and archive separation
//───────────────────────────────────────
#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn rejects_invalid_project_and_traversal() {
        let directory = tempfile::tempdir().unwrap();
        assert!(project_root("../relative").is_err());
        assert!(project_root(directory.path().to_str().unwrap()).is_err());
        fs::write(directory.path().join("project.godot"), "[application]").unwrap();
        let root = project_root(directory.path().to_str().unwrap()).unwrap();
        assert!(asset_path(&root, "project.godot").is_ok());
        assert!(asset_path(&root, "../other.png").is_err());
        assert!(asset_path(&root, "").is_err());
        assert!(validate_settings(Settings {
            project: root.to_str().unwrap().into(),
            archive: root.to_str().unwrap().into(),
            ..Settings::default()
        })
        .is_err());
    }
}
