use crate::model::{Asset, Index, LogicalAsset, Result, Settings};
use rusqlite::{params, Connection, OptionalExtension};
use std::{collections::HashMap, path::Path, time::Duration};

pub type Cache = HashMap<String, (String, Asset)>;

//───────────────────────────────────────
// Function/feature: Open local SQLite settings and rebuildable index tables
//───────────────────────────────────────
pub fn connect(path: &Path) -> Result<Connection> {
    let connection = Connection::open(path)?;
    connection.busy_timeout(Duration::from_secs(5))?;
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), document TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS asset_cache_v1 (
           project TEXT NOT NULL, path TEXT NOT NULL, fingerprint TEXT NOT NULL, document TEXT NOT NULL,
           PRIMARY KEY(project, path)
         );
         CREATE TABLE IF NOT EXISTS scan_warnings_v1 (project TEXT PRIMARY KEY, document TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS logical_asset_cache_v1 (project TEXT PRIMARY KEY, document TEXT NOT NULL);",
    )?;
    Ok(connection)
}

//───────────────────────────────────────
// Function/feature: Persist or load the active workspace configuration
//───────────────────────────────────────
pub fn settings(connection: &Connection) -> Result<Settings> {
    let json: Option<String> = connection
        .query_row("SELECT document FROM settings WHERE id=1", [], |row| {
            row.get(0)
        })
        .optional()?;
    Ok(json
        .map(|value| serde_json::from_str(&value))
        .transpose()?
        .unwrap_or_default())
}

pub fn save_settings(connection: &Connection, settings: &Settings) -> Result<()> {
    connection.execute(
        "INSERT INTO settings (id, document) VALUES (1, ?1) ON CONFLICT(id) DO UPDATE SET document=excluded.document",
        [serde_json::to_string(settings)?],
    )?;
    Ok(())
}

//───────────────────────────────────────
// Function/feature: Read metadata and scan warnings for a project
//───────────────────────────────────────
pub fn load(connection: &Connection, project: &str) -> Result<Cache> {
    let mut statement = connection
        .prepare("SELECT path, fingerprint, document FROM asset_cache_v1 WHERE project=?1")?;
    let mut rows = statement.query([project])?;
    let mut cache = Cache::new();
    while let Some(row) = rows.next()? {
        let json: String = row.get(2)?;
        if let Ok(asset) = serde_json::from_str(&json) {
            cache.insert(row.get(0)?, (row.get(1)?, asset));
        }
    }
    Ok(cache)
}

pub fn indexed(connection: &Connection, project: &str) -> Result<Index> {
    let mut files: Vec<_> = load(connection, project)?
        .into_values()
        .map(|(_, asset)| asset)
        .collect();
    files.sort_by(|first, second| first.path.cmp(&second.path));
    let json: Option<String> = connection
        .query_row(
            "SELECT document FROM scan_warnings_v1 WHERE project=?1",
            [project],
            |row| row.get(0),
        )
        .optional()?;
    let warnings = json
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let logical_json: Option<String> = connection
        .query_row(
            "SELECT document FROM logical_asset_cache_v1 WHERE project=?1",
            [project],
            |row| row.get(0),
        )
        .optional()?;
    let logical_assets = logical_json
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    Ok(Index {
        files,
        warnings,
        logical_assets,
    })
}

//───────────────────────────────────────
// Function/feature: Atomically replace one project's cached snapshot
//───────────────────────────────────────
pub fn store(
    connection: &mut Connection,
    project: &str,
    files: &Cache,
    warnings: &[String],
    logical_assets: &[LogicalAsset],
) -> Result<()> {
    let transaction = connection.transaction()?;
    transaction.execute("DELETE FROM asset_cache_v1 WHERE project=?1", [project])?;
    {
        let mut insert =
            transaction.prepare("INSERT INTO asset_cache_v1 VALUES (?1, ?2, ?3, ?4)")?;
        for (path, (fingerprint, asset)) in files {
            insert.execute(params![
                project,
                path,
                fingerprint,
                serde_json::to_string(asset)?
            ])?;
        }
    }
    transaction.execute(
        "INSERT INTO scan_warnings_v1 VALUES (?1, ?2) ON CONFLICT(project) DO UPDATE SET document=excluded.document",
        params![project, serde_json::to_string(warnings)?],
    )?;
    transaction.execute(
        "INSERT INTO logical_asset_cache_v1 VALUES (?1, ?2) ON CONFLICT(project) DO UPDATE SET document=excluded.document",
        params![project, serde_json::to_string(logical_assets)?],
    )?;
    transaction.commit()?;
    Ok(())
}

//───────────────────────────────────────
// Function/feature: Verify settings and project snapshots survive reopening SQLite
//───────────────────────────────────────
#[cfg(test)]
mod tests {
    use super::*;
    use crate::scanner;
    use std::fs;

    #[test]
    fn settings_and_snapshots_round_trip() {
        let temp = tempfile::tempdir().unwrap();
        let db_path = temp.path().join("workspace.sqlite3");
        let project_path = temp.path().join("game");
        fs::create_dir(&project_path).unwrap();
        fs::write(project_path.join("project.godot"), "[application]").unwrap();
        let project = project_path.to_str().unwrap();
        let mut connection = connect(&db_path).unwrap();
        save_settings(
            &connection,
            &Settings {
                project: project.into(),
                ..Settings::default()
            },
        )
        .unwrap();
        let (files, warnings) = scanner::scan(&project_path.canonicalize().unwrap(), &Cache::new());
        assert_eq!(files.len(), 1);
        store(&mut connection, project, &files, &warnings, &[]).unwrap();
        drop(connection);

        let mut connection = connect(&db_path).unwrap();
        assert_eq!(settings(&connection).unwrap().project, project);
        assert_eq!(
            indexed(&connection, project).unwrap().files[0].path,
            "project.godot"
        );
        assert!(indexed(&connection, "other project")
            .unwrap()
            .files
            .is_empty());
        store(
            &mut connection,
            project,
            &Cache::new(),
            &["test warning".into()],
            &[],
        )
        .unwrap();
        let snapshot = indexed(&connection, project).unwrap();
        assert!(snapshot.files.is_empty());
        assert_eq!(snapshot.warnings, ["test warning"]);
    }
}
