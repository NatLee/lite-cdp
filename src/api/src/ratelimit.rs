//! 追蹤資料的流量限制：同一個來源在一段時間內只能送幾次。只存在記憶體裡，重開就歸零。

use std::{
    collections::HashMap,
    sync::{Mutex, PoisonError},
    time::{Duration, Instant},
};

/// 最多同時記幾個來源。滿了先忘掉過期的，再忘掉最舊的；不會整個清空，
/// 不然只要有人用大量位址灌進來，所有人的限制就一起歸零。
const CAPACITY: usize = 10_000;

/// 一個來源這段時間的開始和送過幾次。
struct Window {
    since: Instant,
    count: u32,
}

pub struct RateLimiter {
    /// 0 是不限制
    limit: u32,
    window: Duration,
    hits: Mutex<HashMap<String, Window>>,
}

impl RateLimiter {
    pub fn new(limit: u32, window: Duration) -> Self {
        Self {
            limit,
            window,
            hits: Mutex::new(HashMap::new()),
        }
    }

    /// 記一次；超過上限時回 `false`。
    pub fn allow(&self, key: &str) -> bool {
        self.allow_at(key, Instant::now())
    }

    fn allow_at(&self, key: &str, now: Instant) -> bool {
        if self.limit == 0 {
            return true;
        }
        // 鎖中毒時保留已經記下的次數，不能因此重置限制
        let mut hits = self.hits.lock().unwrap_or_else(PoisonError::into_inner);
        let live = |w: &Window| now.duration_since(w.since) < self.window;
        match hits.get_mut(key) {
            Some(w) if live(w) => {
                if w.count >= self.limit {
                    return false;
                }
                w.count += 1;
            }
            Some(w) => {
                *w = Window {
                    since: now,
                    count: 1,
                }
            }
            None => {
                if hits.len() >= CAPACITY {
                    hits.retain(|_, w| live(w));
                }
                if hits.len() >= CAPACITY {
                    let oldest = hits.iter().min_by_key(|(_, w)| w.since);
                    if let Some(oldest) = oldest.map(|(key, _)| key.clone()) {
                        hits.remove(&oldest);
                    }
                }
                hits.insert(
                    key.to_owned(),
                    Window {
                        since: now,
                        count: 1,
                    },
                );
            }
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn limits_per_key_and_recovers_after_the_window() {
        let limiter = RateLimiter::new(2, Duration::from_secs(60));
        let start = Instant::now();
        assert!(limiter.allow_at("a", start));
        assert!(limiter.allow_at("a", start));
        assert!(!limiter.allow_at("a", start));
        assert!(limiter.allow_at("b", start), "別的來源不受影響");
        assert!(limiter.allow_at("a", start + Duration::from_secs(61)));
    }

    #[test]
    fn a_flood_of_addresses_stays_bounded_and_does_not_reset_the_others() {
        let limiter = RateLimiter::new(1, Duration::from_secs(60));
        let start = Instant::now();
        assert!(limiter.allow_at("first", start));
        for n in 0..CAPACITY {
            let later = start + Duration::from_millis(1 + n as u64);
            assert!(limiter.allow_at(&format!("flood-{n}"), later));
        }
        let end = start + Duration::from_secs(20);
        assert_eq!(limiter.hits.lock().unwrap().len(), CAPACITY);
        assert!(limiter.allow_at("first", end), "滿了只忘掉最舊的");
        assert!(
            !limiter.allow_at(&format!("flood-{}", CAPACITY - 1), end),
            "其他來源的次數還在"
        );
        // 過期的先清掉，不用動到還有效的
        let expired = start + Duration::from_secs(75);
        assert!(limiter.allow_at("after", expired));
        assert_eq!(limiter.hits.lock().unwrap().len(), 2);
    }

    #[test]
    fn poisoned_lock_preserves_the_rate_limit() {
        let limiter = RateLimiter::new(1, Duration::from_secs(60));
        assert!(limiter.allow("a"));
        let failed = std::panic::catch_unwind(|| {
            let _guard = limiter.hits.lock().unwrap_or_else(PoisonError::into_inner);
            panic!("simulate a failed request while holding the lock");
        });
        assert!(failed.is_err());
        assert!(!limiter.allow("a"));
        assert!(limiter.allow("b"));
    }

    #[test]
    fn zero_means_unlimited() {
        let limiter = RateLimiter::new(0, Duration::from_secs(60));
        assert!((0..100).all(|_| limiter.allow("a")));
    }
}
