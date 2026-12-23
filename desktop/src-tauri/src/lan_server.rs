use std::net::SocketAddr;
use std::sync::{Arc, Mutex};

use axum::{
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use thinkdecision_storage::{
    db::LocalStore,
    models::ExpertInviteInput,
};
use tokio::sync::oneshot;
use tower_http::cors::CorsLayer;

#[derive(Clone)]
struct LanState {
    store: Arc<Mutex<LocalStore>>,
    case_id: String,
}

#[derive(Debug, Serialize)]
pub struct LanSessionInfo {
    pub url: String,
    pub case_id: String,
    pub port: u16,
}

pub struct RunningLanSession {
    pub info: LanSessionInfo,
    pub shutdown_tx: oneshot::Sender<()>,
}

#[derive(Debug, Deserialize)]
struct LanSubmitPayload {
    expert_name: String,
    expert_email: String,
    expert_institution: Option<String>,
    level_id: String,
    matrix: Value,
    matrix_order: Option<Vec<String>>,
    notes: Option<String>,
    #[serde(default)]
    submitted: bool,
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true, "mode": "lan-workshop" }))
}

async fn get_case(State(state): State<LanState>) -> Result<Json<Value>, (StatusCode, String)> {
    let store = state
        .store
        .lock()
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let detail = store
        .get_case_detail(&state.case_id)
        .map_err(|e| (StatusCode::NOT_FOUND, e.to_string()))?;
    // Blind view: omit other experts' judgments & emails.
    Ok(Json(json!({
        "success": true,
        "data": {
            "id": detail.summary.id,
            "name": detail.summary.name,
            "description": detail.summary.description,
            "objective": detail.summary.objective,
            "method": detail.summary.method,
            "method_config": detail.summary.method_config,
            "criteria": detail.criteria,
            "alternatives": detail.alternatives,
            "dependencies": detail.dependencies
        }
    })))
}

async fn submit_judgment(
    State(state): State<LanState>,
    Path(_case_id): Path<String>,
    Json(payload): Json<LanSubmitPayload>,
) -> Result<Json<Value>, (StatusCode, String)> {
    let store = state
        .store
        .lock()
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let expert_id = store
        .upsert_expert(&ExpertInviteInput {
            name: payload.expert_name,
            email: payload.expert_email,
            institution: payload.expert_institution,
            expertise: None,
            weight: 1.0,
        })
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    store
        .save_judgment(
            &state.case_id,
            &expert_id,
            &payload.level_id,
            &payload.matrix,
            payload.matrix_order.as_deref(),
            payload.notes.as_deref(),
            payload.submitted,
        )
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    Ok(Json(json!({ "success": true, "expert_id": expert_id })))
}

pub async fn start_lan_server(
    store: Arc<Mutex<LocalStore>>,
    case_id: String,
    port: u16,
) -> Result<RunningLanSession, String> {
    let lan_ip = local_ip_address::local_ip()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|_| "127.0.0.1".to_string());

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/lan/case", get(get_case))
        .route("/api/lan/cases/{case_id}/judgments", post(submit_judgment))
        .layer(CorsLayer::permissive())
        .with_state(LanState {
            store,
            case_id: case_id.clone(),
        });

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .map_err(|e| format!("Failed to bind LAN port {port}: {e}"))?;

    let (tx, rx) = oneshot::channel::<()>();
    tokio::spawn(async move {
        let _ = axum::serve(listener, app)
            .with_graceful_shutdown(async {
                let _ = rx.await;
            })
            .await;
    });

    Ok(RunningLanSession {
        info: LanSessionInfo {
            url: format!("http://{lan_ip}:{port}"),
            case_id,
            port,
        },
        shutdown_tx: tx,
    })
}
