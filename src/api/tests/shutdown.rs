//! 真的把伺服器跑起來再叫它停：停好之後，資料庫是一個完整的檔案。
#![cfg(unix)]

use std::{
    io::{BufRead, BufReader},
    process::{Command, Stdio},
};

#[test]
fn a_clean_shutdown_leaves_a_single_database_file() {
    let dir = tempfile::TempDir::new().unwrap();
    let mut server = Command::new(env!("CARGO_BIN_EXE_lite-cdp"))
        .env("CDP_BIND", "127.0.0.1:0")
        .env("CDP_DATA_DIR", dir.path())
        .env("CDP_RETENTION_DAYS", "30")
        .env("RUST_LOG", "info")
        .env_remove("CDP_DATABASE_PATH")
        .env_remove("CDP_PUBLIC_URL")
        .env_remove("ACCESS_PUBLIC_URL")
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut log = BufReader::new(server.stdout.take().unwrap()).lines();
    assert!(log.any(|line| line.unwrap().contains("http://127.0.0.1:")));
    let wal = dir.path().join("lite-cdp.db-wal");
    assert!(wal.exists(), "執行中會有 WAL");

    let killed = Command::new("kill")
        .args(["-TERM", &server.id().to_string()])
        .status()
        .unwrap();
    assert!(killed.success());
    // 把輸出讀完，它才不會卡在寫記錄
    log.for_each(drop);
    assert!(server.wait().unwrap().success());
    assert!(dir.path().join("lite-cdp.db").exists());
    // 併完的 WAL 會被刪掉，或只剩一個空檔
    let left = std::fs::metadata(&wal).map_or(0, |file| file.len());
    assert_eq!(left, 0, "WAL 應該已經併回主檔");
}
