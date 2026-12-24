//! 一個網站的總覽：有多少人、最近的流量、熱門頁面和來源。

use std::collections::HashMap;

use super::people::Activity;
use crate::{
    auth::CurrentUser, db, error::AppResult, routes::sites::ensure_visible, state::AppState,
};
use axum::{
    extract::{Path, Query, State},
    Json,
};
use chrono::{Duration, NaiveTime, Utc};
use serde::{Deserialize, Serialize};

const DAYS: i64 = 30;

#[derive(Deserialize)]
pub struct OverviewQuery {
    /// 瀏覽器的時區比 UTC 快幾分鐘（台灣是 480）；每天的數字照這個時區切
    tz_offset: Option<i64>,
}

#[derive(Serialize)]
struct Totals {
    people: i64,
    identified: i64,
    anonymous: i64,
}

#[derive(Serialize)]
struct Window {
    visitors: i64,
    pageviews: i64,
    /// 第一次來的人
    new_people: i64,
    /// 這段時間被認出來的人
    identified: i64,
}

#[derive(Serialize)]
struct Day {
    date: String,
    pageviews: i64,
    visitors: i64,
}

#[derive(Serialize, sqlx::FromRow)]
struct TopPage {
    path: String,
    title: String,
    pageviews: i64,
    visitors: i64,
}

#[derive(Serialize, sqlx::FromRow)]
struct TopReferrer {
    host: String,
    visitors: i64,
}

#[derive(Serialize, sqlx::FromRow)]
struct LabelCount {
    id: i64,
    name: String,
    color: String,
    people: i64,
}

#[derive(Serialize, sqlx::FromRow)]
struct RecentPerson {
    id: i64,
    user_id: String,
    email: String,
    name: String,
    identified_at: Option<String>,
}

#[derive(Serialize)]
struct Engagement {
    activity: Activity,
    member: i64,
    anonymous: i64,
}

#[derive(Serialize)]
pub struct Overview {
    engagement: Vec<Engagement>,
    totals: Totals,
    last_7_days: Window,
    previous_7_days: Window,
    /// 最近 30 天，從最舊到今天，沒有資料的日子也有一筆
    daily: Vec<Day>,
    top_pages: Vec<TopPage>,
    top_referrers: Vec<TopReferrer>,
    labels: Vec<LabelCount>,
    recent_identified: Vec<RecentPerson>,
}

/// 一段時間裡有幾個人來過、看了幾頁。
async fn traffic(state: &AppState, site_id: i64, from: &str, to: &str) -> AppResult<(i64, i64)> {
    Ok(sqlx::query_as(
        "SELECT COUNT(DISTINCT person_id), COALESCE(SUM(type = 'pageview'), 0) FROM events
         WHERE site_id = ? AND created_at >= ? AND created_at < ?",
    )
    .bind(site_id)
    .bind(from)
    .bind(to)
    .fetch_one(&state.db)
    .await?)
}

/// 所有跟「人」有關的數字，掃一次就好。三個活躍度的分界和名單的篩選（[`Activity::push`]）相同。
#[derive(sqlx::FromRow)]
struct PeopleCounts {
    people: i64,
    identified: i64,
    recent: i64,
    recent_members: i64,
    cooling: i64,
    cooling_members: i64,
    new_now: i64,
    identified_now: i64,
    new_before: i64,
    identified_before: i64,
}

async fn count_people(
    state: &AppState,
    site_id: i64,
    [fortnight, week, end]: [&str; 3],
    month: &str,
) -> AppResult<PeopleCounts> {
    Ok(sqlx::query_as(
        "SELECT COUNT(*) AS people,
                COALESCE(SUM(known), 0) AS identified,
                COALESCE(SUM(last_seen >= ?2), 0) AS recent,
                COALESCE(SUM(known AND last_seen >= ?2), 0) AS recent_members,
                COALESCE(SUM(last_seen < ?2 AND last_seen >= ?4), 0) AS cooling,
                COALESCE(SUM(known AND last_seen < ?2 AND last_seen >= ?4), 0) AS cooling_members,
                COALESCE(SUM(first_seen >= ?2 AND first_seen < ?3), 0) AS new_now,
                COALESCE(SUM(identified_at >= ?2 AND identified_at < ?3), 0) AS identified_now,
                COALESCE(SUM(first_seen >= ?1 AND first_seen < ?2), 0) AS new_before,
                COALESCE(SUM(identified_at >= ?1 AND identified_at < ?2), 0) AS identified_before
         FROM (SELECT first_seen, last_seen, identified_at, (email != '' OR user_id != '') AS known
               FROM people WHERE site_id = ?5)",
    )
    .bind(fortnight)
    .bind(week)
    .bind(end)
    .bind(month)
    .bind(site_id)
    .fetch_one(&state.db)
    .await?)
}

pub async fn overview(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(site_id): Path<i64>,
    Query(query): Query<OverviewQuery>,
) -> AppResult<Json<Overview>> {
    ensure_visible(&state, &user, site_id).await?;
    let now = Utc::now();
    let offset = Duration::minutes(query.tz_offset.unwrap_or(0).clamp(-840, 840));

    let fortnight = db::format_time(now - Duration::days(14));
    let week = db::format_time(now - Duration::days(7));
    let month = db::format_time(now - Duration::days(30));
    let end = db::format_time(now + Duration::seconds(1));
    let counts = count_people(&state, site_id, [&fortnight, &week, &end], &month).await?;
    let traffic_now = traffic(&state, site_id, &week, &end).await?;
    let traffic_before = traffic(&state, site_id, &fortnight, &week).await?;

    // 30 天前那一天的半夜（照瀏覽器的時區）
    let today = (now + offset).date_naive();
    let first_day = today - Duration::days(DAYS - 1);
    let since = db::format_time(first_day.and_time(NaiveTime::MIN).and_utc() - offset);

    let rows: Vec<(String, i64, i64)> = sqlx::query_as(
        "SELECT date(created_at, ?) AS day, COALESCE(SUM(type = 'pageview'), 0),
                COUNT(DISTINCT person_id)
         FROM events WHERE site_id = ? AND created_at >= ? GROUP BY day",
    )
    .bind(format!("{:+} minutes", offset.num_minutes()))
    .bind(site_id)
    .bind(&since)
    .fetch_all(&state.db)
    .await?;
    let by_day: HashMap<String, (i64, i64)> = rows
        .into_iter()
        .map(|(day, pageviews, visitors)| (day, (pageviews, visitors)))
        .collect();
    let daily = (0..DAYS)
        .map(|i| {
            let date = (first_day + Duration::days(i)).to_string();
            let (pageviews, visitors) = by_day.get(&date).copied().unwrap_or_default();
            Day {
                date,
                pageviews,
                visitors,
            }
        })
        .collect();

    // 同一個路徑的標題取最新的那一筆（SQLite：只有一個 MAX 時，其他欄位跟著那一列）
    let top_pages: Vec<TopPage> = sqlx::query_as(
        "SELECT path, title, COUNT(*) AS pageviews, COUNT(DISTINCT person_id) AS visitors,
                MAX(created_at) AS last_at
         FROM events WHERE site_id = ? AND type = 'pageview' AND created_at >= ?
         GROUP BY path ORDER BY pageviews DESC, path LIMIT 8",
    )
    .bind(site_id)
    .bind(&since)
    .fetch_all(&state.db)
    .await?;

    let top_referrers: Vec<TopReferrer> = sqlx::query_as(
        "SELECT referrer_host AS host, COUNT(DISTINCT person_id) AS visitors
         FROM events WHERE site_id = ? AND referrer_host != '' AND created_at >= ?
         GROUP BY referrer_host ORDER BY visitors DESC, host LIMIT 8",
    )
    .bind(site_id)
    .bind(&since)
    .fetch_all(&state.db)
    .await?;

    let labels: Vec<LabelCount> = sqlx::query_as(
        "SELECT l.id, l.name, l.color,
            (SELECT COUNT(*) FROM person_labels pl
              WHERE pl.label_id = l.id AND pl.hits >= l.min_hits) AS people
         FROM labels l WHERE l.site_id = ? ORDER BY people DESC, l.name",
    )
    .bind(site_id)
    .fetch_all(&state.db)
    .await?;

    let recent_identified: Vec<RecentPerson> = sqlx::query_as(
        "SELECT id, email, user_id, name, identified_at FROM people
         WHERE site_id = ? AND (email != '' OR user_id != '') ORDER BY identified_at DESC, id DESC LIMIT 6",
    )
    .bind(site_id)
    .fetch_all(&state.db)
    .await?;

    let engagement = [
        (Activity::Recent, counts.recent, counts.recent_members),
        (Activity::Cooling, counts.cooling, counts.cooling_members),
        (
            Activity::Dormant,
            counts.people - counts.recent - counts.cooling,
            counts.identified - counts.recent_members - counts.cooling_members,
        ),
    ]
    .into_iter()
    .map(|(activity, all, member)| Engagement {
        activity,
        member,
        anonymous: all - member,
    })
    .collect();
    Ok(Json(Overview {
        engagement,
        totals: Totals {
            people: counts.people,
            identified: counts.identified,
            anonymous: counts.people - counts.identified,
        },
        last_7_days: Window {
            visitors: traffic_now.0,
            pageviews: traffic_now.1,
            new_people: counts.new_now,
            identified: counts.identified_now,
        },
        previous_7_days: Window {
            visitors: traffic_before.0,
            pageviews: traffic_before.1,
            new_people: counts.new_before,
            identified: counts.identified_before,
        },
        daily,
        top_pages,
        top_referrers,
        labels,
        recent_identified,
    }))
}
