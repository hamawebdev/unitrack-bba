mod auth;

use tauri_plugin_sql::{Migration, MigrationKind};

/// Connection string used by both the Rust migration registration and the
/// frontend `Database.load(...)` call. `tauri-plugin-sql` resolves the
/// relative path inside the app's data directory.
const DB_URL: &str = "sqlite:unitrack.db";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "create initial schema",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "seed default admin account",
            sql: include_str!("../migrations/0002_seed_admin.sql"),
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, migrations)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            auth::hash_password,
            auth::verify_password
        ])
        .run(tauri::generate_context!())
        .expect("error while running UniTrack");
}
