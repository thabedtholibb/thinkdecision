use serde::Serialize;
use serde_json::Value;
use std::sync::{Arc, Mutex};
use thinkdecision_storage::db::LocalStore;

#[derive(Debug, Serialize)]
pub struct SyncOutcome {
    pub case_id: String,
    pub remote_case_id: String,
    pub server_url: String,
    pub status: String,
}

/// Optional Cloud Sync: publishes a local SQLite case to the remote Think Decision API
/// and records its remote mapping in `sync_state`.
pub async fn sync_case_online(
    store: Arc<Mutex<LocalStore>>,
    case_id: String,
    server_url: String,
    auth_token: Option<String>,
) -> Result<SyncOutcome, String> {
    let detail = {
        let db = store.lock().map_err(|e| e.to_string())?;
        db.get_case_detail(&case_id).map_err(|e| e.to_string())?
    };

    let base = server_url.trim_end_matches('/');
    let client = reqwest::Client::new();
    let mut req = client.post(format!("{base}/cases/publish")).json(&detail);
    if let Some(tok) = auth_token.filter(|t| !t.is_empty()) {
        req = req.bearer_auth(tok);
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("Network error connecting to {base}: {e}"))?;

    let status_code = resp.status();
    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("Invalid JSON response from server: {e}"))?;

    if !status_code.is_success() {
        let msg = body
            .get("message")
            .and_then(|v| v.as_str())
            .unwrap_or("Cloud sync failed");
        return Err(format!("Server returned {status_code}: {msg}"));
    }

    let remote_id = body
        .pointer("/data/id")
        .or_else(|| body.pointer("/data/case/id"))
        .and_then(|v| v.as_str())
        .unwrap_or(&case_id)
        .to_string();

    {
        let db = store.lock().map_err(|e| e.to_string())?;
        db.set_sync_state(&case_id, "cloud", Some(&remote_id), Some(base))
            .map_err(|e| e.to_string())?;
    }

    Ok(SyncOutcome {
        case_id,
        remote_case_id: remote_id,
        server_url: base.to_string(),
        status: "synced".to_string(),
    })
}
