#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod database;
mod model;
mod paths;
mod scanner;
mod storybound;

use base64::{engine::general_purpose::STANDARD, Engine};
use image::{ImageFormat, ImageReader};
use model::{Index, Result, Settings};
use std::{
    io::{Cursor, Write},
    path::PathBuf,
    sync::{Arc, Mutex},
};
use tauri::{Manager, State};

struct Workspace {
    database: PathBuf,
    index_job: Arc<Mutex<()>>,
    thumbnails: Arc<Mutex<()>>,
}

//───────────────────────────────────────
// Function/feature: Isolate blocking project and database work from the webview
//───────────────────────────────────────
async fn background<T: Send + 'static>(
    task: impl FnOnce() -> Result<T> + Send + 'static,
) -> std::result::Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())
}

//───────────────────────────────────────
// Function/feature: Read or persist settings in application-local storage
//───────────────────────────────────────
#[tauri::command]
async fn read_settings(workspace: State<'_, Workspace>) -> std::result::Result<Settings, String> {
    let path = workspace.database.clone();
    background(move || database::settings(&database::connect(&path)?)).await
}

#[tauri::command]
async fn save_settings(
    settings: Settings,
    workspace: State<'_, Workspace>,
) -> std::result::Result<Settings, String> {
    let path = workspace.database.clone();
    let job = Arc::clone(&workspace.index_job);
    background(move || {
        let _guard = job.lock().map_err(|_| "Workspace lock unavailable.")?;
        let settings = paths::validate_settings(settings)?;
        if !settings.project.is_empty() {
            let storage = path
                .parent()
                .ok_or("Application data directory is unavailable.")?
                .canonicalize()?;
            if storage.starts_with(paths::project_root(&settings.project)?) {
                return Err("Application data directory must be outside the project.".into());
            }
        }
        database::save_settings(&database::connect(&path)?, &settings)?;
        Ok(settings)
    })
    .await
}

//───────────────────────────────────────
// Function/feature: Restrict read commands to the configured project
//───────────────────────────────────────
fn active_project(connection: &rusqlite::Connection, project: &str) -> Result<PathBuf> {
    if project.is_empty() || database::settings(connection)?.project != project {
        return Err("Select and save this project in Settings first.".into());
    }
    paths::project_root(project)
}

//───────────────────────────────────────
// Function/feature: Return cached metadata for the active project
//───────────────────────────────────────
#[tauri::command]
async fn cached_index(
    project: String,
    workspace: State<'_, Workspace>,
) -> std::result::Result<Index, String> {
    let path = workspace.database.clone();
    background(move || {
        let connection = database::connect(&path)?;
        active_project(&connection, &project)?;
        database::indexed(&connection, &project)
    })
    .await
}

//───────────────────────────────────────
// Function/feature: Scan and atomically publish a read-only project snapshot
//───────────────────────────────────────
#[tauri::command]
async fn scan_project(
    project: String,
    workspace: State<'_, Workspace>,
) -> std::result::Result<Index, String> {
    let path = workspace.database.clone();
    let job = Arc::clone(&workspace.index_job);
    background(move || {
        let _guard = job
            .try_lock()
            .map_err(|_| "A workspace operation is already running.")?;
        let mut connection = database::connect(&path)?;
        let root = active_project(&connection, &project)?;
        let previous = database::load(&connection, &project)?;
        let (mut cache, mut warnings) = scanner::scan(&root, &previous);
        let mut files: Vec<_> = cache.values().map(|(_, asset)| asset.clone()).collect();
        let logical_assets = storybound::enrich(&root, &mut files, &mut warnings);
        for asset in &files {
            if let Some((_, cached)) = cache.get_mut(&asset.path) {
                *cached = asset.clone();
            } else if asset.kind == "Missing reference" {
                cache.insert(asset.path.clone(), ("virtual-reference".into(), asset.clone()));
            }
        }
        database::store(&mut connection, &project, &cache, &warnings, &logical_assets)?;
        Ok(Index {
            files,
            warnings,
            logical_assets,
        })
    })
    .await
}

//───────────────────────────────────────
// Function/feature: Create a small project image preview on demand
//───────────────────────────────────────
#[tauri::command]
async fn thumbnail(
    project: String,
    path: String,
    workspace: State<'_, Workspace>,
) -> std::result::Result<String, String> {
    let database = workspace.database.clone();
    let slots = Arc::clone(&workspace.thumbnails);
    background(move || {
        let _guard = slots.lock().map_err(|_| "Thumbnail worker unavailable.")?;
        let connection = database::connect(&database)?;
        let root = active_project(&connection, &project)?;
        if scanner::classify(&path) != ("Source", "Image") {
            return Err("Thumbnail requires a source image.".into());
        }
        let source = paths::asset_path(&root, &path)?;
        if source.metadata()?.len() > 64 * 1024 * 1024 {
            return Err("Image is too large to preview.".into());
        }
        let reader = ImageReader::open(&source)?.with_guessed_format()?;
        let (width, height) = reader.into_dimensions()?;
        if u64::from(width) * u64::from(height) > 40_000_000 {
            return Err("Image is too large to preview.".into());
        }
        let image = ImageReader::open(&source)?
            .with_guessed_format()?
            .decode()?;
        let mut bytes = Cursor::new(Vec::new());
        image
            .thumbnail(320, 220)
            .write_to(&mut bytes, ImageFormat::Png)?;
        Ok(format!(
            "data:image/png;base64,{}",
            STANDARD.encode(bytes.into_inner())
        ))
    })
    .await
}

//───────────────────────────────────────
// Function/feature: Write a fresh candidate under the system temporary directory
//───────────────────────────────────────
#[tauri::command]
async fn write_candidate(
    bytes: Vec<u8>,
    mime: String,
    workspace: State<'_, Workspace>,
) -> std::result::Result<String, String> {
    let database = workspace.database.clone();
    let job = Arc::clone(&workspace.index_job);
    background(move || {
        let _guard = job.lock().map_err(|_| "Workspace lock unavailable.")?;
        if bytes.is_empty() || bytes.len() > 32 * 1024 * 1024 {
            return Err("Candidate must be between 1 byte and 32 MiB.".into());
        }
        let (extension, expected) = match mime.as_str() {
            "image/png" => (".png", ImageFormat::Png),
            "image/webp" => (".webp", ImageFormat::WebP),
            "image/jpeg" => (".jpeg", ImageFormat::Jpeg),
            _ => return Err("Unsupported candidate format.".into()),
        };
        if image::guess_format(&bytes)? != expected {
            return Err("Candidate format does not match its contents.".into());
        }
        let temp = std::env::temp_dir().canonicalize()?;
        let settings = database::settings(&database::connect(&database)?)?;
        if !settings.project.is_empty() && temp.starts_with(paths::project_root(&settings.project)?)
        {
            return Err("System temporary directory must be outside the project.".into());
        }
        let mut output = tempfile::Builder::new()
            .prefix("storybound-candidate-")
            .suffix(extension)
            .tempfile_in(temp)?;
        output.write_all(&bytes)?;
        output.as_file().sync_all()?;
        let (_, path) = output.keep()?;
        Ok(path.to_string_lossy().into_owned())
    })
    .await
}

//───────────────────────────────────────
// Function/feature: Initialise one workspace and register native commands
//───────────────────────────────────────
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let directory = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            app.manage(Workspace {
                database: directory.join("workspace.sqlite3"),
                index_job: Arc::new(Mutex::new(())),
                thumbnails: Arc::new(Mutex::new(())),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_settings,
            save_settings,
            cached_index,
            scan_project,
            thumbnail,
            write_candidate
        ])
        .run(tauri::generate_context!())
        .expect("Storybound Studio failed to start");
}
