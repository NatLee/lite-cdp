//! 定期刪掉太舊的事件（`CDP_RETENTION_DAYS`）。人的資料會留著，只是看不到那麼久以前做了什麼。
//!
//! 整個資料庫只有一個寫入鎖，拿太久收事件就會失敗。所以一次只刪一小批，每批自己一個交易，
//! 中間停一下讓收事件的先走；瀏覽頁數和標籤次數在同一個交易裡扣掉，任何時候看都是對的。

use std::{
    collections::HashMap,
    time::{Duration, Instant},
};

use anyhow::Result;
use sqlx::{QueryBuilder, SqlitePool};

use crate::{db, ingest::Event, labels, state::AppState};

/// 一批最多刪幾筆。
const BATCH: usize = 500;

#[derive(sqlx::FromRow)]
struct OldEvent {
    id: i64,
    person_id: i64,
    #[sqlx(rename = "type")]
    kind: String,
    name: String,
    url: String,
    path: String,
    title: String,
}

/// 刪掉比 `days` 天更早的事件，回傳刪了幾筆。
pub async fn purge(pool: &SqlitePool, days: u32) -> Result<u64> {
    let cutoff = db::format_time(chrono::Utc::now() - chrono::Duration::days(i64::from(days)));
    let sites: Vec<i64> = sqlx::query_scalar("SELECT id FROM sites")
        .fetch_all(pool)
        .await?;
    let mut total = 0;
    for site_id in sites {
        loop {
            let started = Instant::now();
            let deleted = purge_batch(pool, site_id, &cutoff).await?;
            total += deleted as u64;
            if deleted < BATCH {
                break;
            }
            // 停得和剛才做得一樣久，等鎖的請求一定輪得到
            let pause = started.elapsed();
            tokio::time::sleep(pause.clamp(Duration::from_millis(25), Duration::from_secs(1)))
                .await;
        }
    }
    Ok(total)
}

async fn purge_batch(pool: &SqlitePool, site_id: i64, cutoff: &str) -> Result<usize> {
    let mut tx = pool.begin_with("BEGIN IMMEDIATE").await?;
    let old: Vec<OldEvent> = sqlx::query_as(
        "SELECT id, person_id, type, name, url, path, title FROM events
         WHERE site_id = ? AND created_at < ? ORDER BY created_at LIMIT ?",
    )
    .bind(site_id)
    .bind(cutoff)
    .bind(BATCH as i64)
    .fetch_all(&mut *tx)
    .await?;
    if old.is_empty() {
        return Ok(0);
    }

    let mut delete = QueryBuilder::new("DELETE FROM events WHERE id IN (");
    let mut ids = delete.separated(", ");
    for event in &old {
        ids.push_bind(event.id);
    }
    delete.push(")");
    delete.build().execute(&mut *tx).await?;

    // 收的時候加了多少，刪的時候就扣多少：用同一套比對，不必重算整個網站
    let rules = labels::site_rules(&mut tx, site_id).await?;
    let mut pageviews: HashMap<i64, i64> = HashMap::new();
    let mut hits: HashMap<(i64, i64), i64> = HashMap::new();
    let deleted = old.len();
    for row in old {
        let person_id = row.person_id;
        let Some(event) = counted(row) else { continue };
        if event.kind == "pageview" {
            *pageviews.entry(person_id).or_default() += 1;
        }
        for label_id in labels::matching(&rules, &event) {
            *hits.entry((person_id, label_id)).or_default() += 1;
        }
    }
    for (person_id, count) in pageviews {
        sqlx::query("UPDATE people SET pageviews = max(0, pageviews - ?) WHERE id = ?")
            .bind(count)
            .bind(person_id)
            .execute(&mut *tx)
            .await?;
    }
    for ((person_id, label_id), count) in hits {
        sqlx::query(
            "UPDATE person_labels SET hits = hits - ? WHERE person_id = ? AND label_id = ?",
        )
        .bind(count)
        .bind(person_id)
        .bind(label_id)
        .execute(&mut *tx)
        .await?;
        sqlx::query("DELETE FROM person_labels WHERE person_id = ? AND label_id = ? AND hits <= 0")
            .bind(person_id)
            .bind(label_id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(deleted)
}

/// 會影響瀏覽頁數或標籤的事件；捲動和 identify 都不算。
fn counted(row: OldEvent) -> Option<Event> {
    let kind = match row.kind.as_str() {
        "pageview" => "pageview",
        "click" => "click",
        "custom" => "custom",
        _ => return None,
    };
    Some(Event {
        event_id: String::new(),
        happened_at: None,
        kind,
        name: row.name,
        url: row.url,
        path: row.path,
        title: row.title,
        referrer: String::new(),
        referrer_host: String::new(),
        props: String::new(),
    })
}

/// 啟動時跑一次，之後每 6 小時一次。伺服器停止、連線池關閉時，做完手上這一批就結束。
pub fn spawn(state: AppState) {
    let days = state.config.retention_days;
    if days == 0 {
        return;
    }
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_secs(6 * 3600));
        loop {
            timer.tick().await;
            match purge(&state.db, days).await {
                Ok(0) => {}
                Ok(deleted) => tracing::info!("刪掉了 {deleted} 筆超過 {days} 天的事件"),
                Err(_) if state.db.is_closed() => return,
                Err(err) => tracing::error!("清舊事件失敗：{err:#}"),
            }
        }
    });
}
