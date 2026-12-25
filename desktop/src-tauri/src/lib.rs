mod google_auth;
mod lan_server;
mod sync;

use std::sync::{Arc, Mutex};

use google_auth::{sign_in_with_google, GoogleAuthOutcome};

use lan_server::{start_lan_server, LanSessionInfo, RunningLanSession};
use serde_json::Value;
use sync::{sync_case_online, SyncOutcome};
use tauri::{Manager, State};
use thinkdecision_core::methods::{list_methods, MethodMeta};
use thinkdecision_storage::{
    db::LocalStore,
    exchange::{
        export_expert_package, export_expert_response, import_case_package, import_expert_response,
        ExpertCasePackage, ExpertResponsePackage,
    },
    models::{
        CaseDetail, CaseSummary, CreateCaseInput, ExpertInviteInput, FacilitatorEntryInput,
        SavedJudgment, UserProfile,
    },
};

struct AppState {
    store: Arc<Mutex<LocalStore>>,
    lan: Mutex<Option<RunningLanSession>>,
}

#[tauri::command]
fn cmd_get_local_profile(state: State<'_, AppState>) -> Result<UserProfile, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.get_local_profile().map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_switch_local_role(state: State<'_, AppState>, role: String) -> Result<UserProfile, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.switch_local_role(&role).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_list_methods() -> Vec<MethodMeta> {
    list_methods()
}

#[tauri::command]
fn cmd_list_cases(state: State<'_, AppState>) -> Result<Vec<CaseSummary>, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.list_cases().map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_get_case_detail(state: State<'_, AppState>, case_id: String) -> Result<CaseDetail, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.get_case_detail(&case_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_create_case(
    state: State<'_, AppState>,
    input: CreateCaseInput,
) -> Result<CaseDetail, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.create_case(input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_delete_case(state: State<'_, AppState>, case_id: String) -> Result<(), String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.delete_case(&case_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_list_experts(state: State<'_, AppState>) -> Result<Vec<UserProfile>, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.list_experts().map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_upsert_expert(
    state: State<'_, AppState>,
    input: ExpertInviteInput,
) -> Result<String, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.upsert_expert(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_save_judgment(
    state: State<'_, AppState>,
    case_id: String,
    level_id: String,
    matrix: Value,
    matrix_order: Option<Vec<String>>,
    notes: Option<String>,
    submitted: bool,
) -> Result<(), String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    let me = db.get_local_profile().map_err(|e| e.to_string())?;
    db.save_judgment(
        &case_id,
        &me.id,
        &level_id,
        &matrix,
        matrix_order.as_deref(),
        notes.as_deref(),
        submitted,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_submit_judgments(
    state: State<'_, AppState>,
    case_id: String,
    expert_id: Option<String>,
) -> Result<(), String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    let eid = match expert_id {
        Some(id) if !id.is_empty() => id,
        _ => db.get_local_profile().map_err(|e| e.to_string())?.id,
    };
    db.submit_expert_judgments(&case_id, &eid)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_get_my_judgments(
    state: State<'_, AppState>,
    case_id: String,
) -> Result<Vec<SavedJudgment>, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    let me = db.get_local_profile().map_err(|e| e.to_string())?;
    db.get_expert_judgments(&case_id, &me.id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_save_facilitator_judgments(
    state: State<'_, AppState>,
    case_id: String,
    expert_id: String,
    input: FacilitatorEntryInput,
) -> Result<usize, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.save_facilitator_judgments(&case_id, &expert_id, input)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_compute_results(
    state: State<'_, AppState>,
    case_id: String,
    method: Option<String>,
) -> Result<Value, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    db.compute_case_results(&case_id, method.as_deref().unwrap_or("AIJ"))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_export_case_package(
    state: State<'_, AppState>,
    case_id: String,
    target_expert: Option<ExpertInviteInput>,
) -> Result<String, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    let pkg = export_expert_package(&db, &case_id, target_expert).map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&pkg).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_import_case_package(
    state: State<'_, AppState>,
    json_content: String,
) -> Result<String, String> {
    let pkg: ExpertCasePackage =
        serde_json::from_str(&json_content).map_err(|e| format!("Invalid .tdec package: {e}"))?;
    let db = state.store.lock().map_err(|e| e.to_string())?;
    import_case_package(&db, &pkg).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_export_expert_response(
    state: State<'_, AppState>,
    case_id: String,
    origin_case_id: Option<String>,
) -> Result<String, String> {
    let db = state.store.lock().map_err(|e| e.to_string())?;
    let me = db.get_local_profile().map_err(|e| e.to_string())?;
    let pkg = export_expert_response(
        &db,
        &case_id,
        origin_case_id.as_deref(),
        &me.id,
        &me.name,
        &me.email,
        me.institution,
    )
    .map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&pkg).map_err(|e| e.to_string())
}

#[tauri::command]
fn cmd_import_expert_response(
    state: State<'_, AppState>,
    target_case_id: String,
    json_content: String,
) -> Result<usize, String> {
    let pkg: ExpertResponsePackage = serde_json::from_str(&json_content)
        .map_err(|e| format!("Invalid .tdec-resp package: {e}"))?;
    let db = state.store.lock().map_err(|e| e.to_string())?;
    import_expert_response(&db, &target_case_id, &pkg).map_err(|e| e.to_string())
}

#[tauri::command]
async fn cmd_start_lan_session(
    state: State<'_, AppState>,
    case_id: String,
    port: Option<u16>,
) -> Result<LanSessionInfo, String> {
    {
        let mut guard = state.lan.lock().map_err(|e| e.to_string())?;
        if let Some(running) = guard.take() {
            let _ = running.shutdown_tx.send(());
        }
    }
    let session = start_lan_server(state.store.clone(), case_id, port.unwrap_or(8787)).await?;
    let info = LanSessionInfo {
        url: session.info.url.clone(),
        case_id: session.info.case_id.clone(),
        port: session.info.port,
    };
    let mut guard = state.lan.lock().map_err(|e| e.to_string())?;
    *guard = Some(session);
    Ok(info)
}

#[tauri::command]
fn cmd_stop_lan_session(state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.lan.lock().map_err(|e| e.to_string())?;
    if let Some(running) = guard.take() {
        let _ = running.shutdown_tx.send(());
    }
    Ok(())
}

#[tauri::command]
async fn cmd_sync_case_online(
    state: State<'_, AppState>,
    case_id: String,
    server_url: String,
    auth_token: Option<String>,
) -> Result<SyncOutcome, String> {
    sync_case_online(state.store.clone(), case_id, server_url, auth_token).await
}

#[tauri::command]
async fn cmd_google_sign_in(
    server_url: String,
    role: Option<String>,
) -> Result<GoogleAuthOutcome, String> {
    sign_in_with_google(server_url, role.unwrap_or_else(|| "creator".into())).await
}

#[tauri::command]
fn cmd_save_file(
    app: tauri::AppHandle,
    filename: String,
    text: Option<String>,
    bytes: Option<Vec<u8>>,
) -> Result<String, String> {
    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().desktop_dir())
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Cannot resolve Downloads directory: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Cannot create directory: {e}"))?;

    let safe_name: String = filename
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();
    let final_name = if safe_name.trim().is_empty() {
        "thinkdecision_export.txt".to_string()
    } else {
        safe_name
    };
    let dest = dir.join(&final_name);

    if let Some(raw) = bytes {
        std::fs::write(&dest, raw).map_err(|e| format!("Failed writing file: {e}"))?;
    } else if let Some(txt) = text {
        std::fs::write(&dest, txt.as_bytes()).map_err(|e| format!("Failed writing file: {e}"))?;
    } else {
        return Err("No file content provided".into());
    }

    Ok(dest.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app_data_dir");
            std::fs::create_dir_all(&data_dir).expect("failed to create app_data_dir");
            let db_path = data_dir.join("thinkdecision.sqlite");
            let store = LocalStore::open(&db_path).expect("failed to initialize SQLite store");
            app.manage(AppState {
                store: Arc::new(Mutex::new(store)),
                lan: Mutex::new(None),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cmd_get_local_profile,
            cmd_switch_local_role,
            cmd_list_methods,
            cmd_list_cases,
            cmd_get_case_detail,
            cmd_create_case,
            cmd_delete_case,
            cmd_list_experts,
            cmd_upsert_expert,
            cmd_save_judgment,
            cmd_submit_judgments,
            cmd_get_my_judgments,
            cmd_save_facilitator_judgments,
            cmd_compute_results,
            cmd_export_case_package,
            cmd_import_case_package,
            cmd_export_expert_response,
            cmd_import_expert_response,
            cmd_start_lan_session,
            cmd_stop_lan_session,
            cmd_sync_case_online,
            cmd_google_sign_in,
            cmd_save_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Think Decision desktop application");
}
