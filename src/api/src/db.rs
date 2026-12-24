use std::{path::Path, time::Duration};

use anyhow::{Context, Result};
use sqlx::{
    sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions},
    ConnectOptions, Connection, SqlitePool,
};

pub async fn connect(path: &Path) -> Result<SqlitePool> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("建立資料夾失敗：{}", parent.display()))?;
        }
    }
    let options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(10));
    let pool = SqlitePoolOptions::new()
        .max_connections(8)
        .connect_with(options)
        .await
        .with_context(|| format!("開不了資料庫：{}", path.display()))?;
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .context("資料庫 migration 失敗")?;
    Ok(pool)
}

/// 停機時用：關掉所有連線，並把 WAL 併回主檔，留下單一完整的資料庫檔案。
pub async fn close(pool: SqlitePool) -> sqlx::Result<()> {
    let options = pool.connect_options();
    pool.close().await;
    // SQLite 只在最後一條連線關閉時自動合併，好幾條同時關的話誰都不算最後一條，所以明確做一次
    let mut last = options.connect().await?;
    sqlx::query("PRAGMA wal_checkpoint(TRUNCATE)")
        .execute(&mut last)
        .await?;
    last.close().await
}

/// 現在的 UTC 時間（RFC 3339，到秒）。
pub fn now() -> String {
    format_time(chrono::Utc::now())
}

pub fn format_time(t: chrono::DateTime<chrono::Utc>) -> String {
    t.to_rfc3339_opts(chrono::SecondsFormat::Secs, true)
}
