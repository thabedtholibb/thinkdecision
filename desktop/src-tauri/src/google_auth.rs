use std::collections::HashMap;
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::{extract::Query, response::Html, routing::get, Router};
use serde::Serialize;
use tokio::sync::oneshot;

#[derive(Debug, Clone, Serialize)]
pub struct GoogleAuthUser {
    pub id: String,
    pub name: String,
    pub email: String,
    pub role: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct GoogleAuthOutcome {
    pub token: String,
    pub user: GoogleAuthUser,
}

fn open_system_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

/// Starts a one-shot loopback HTTP server on 127.0.0.1:<ephemeral_port>/callback,
/// opens the system browser to `${server_url}/auth/google?role=...&desktop_redirect=...`,
/// and awaits the verified token + user returned by the backend callback.
pub async fn sign_in_with_google(
    server_url: String,
    role: String,
) -> Result<GoogleAuthOutcome, String> {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("Failed to bind OAuth loopback port: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| e.to_string())?
        .port();

    let (result_tx, result_rx) = oneshot::channel::<Result<GoogleAuthOutcome, String>>();
    let shared_tx = Arc::new(Mutex::new(Some(result_tx)));
    let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
    let shared_shutdown = Arc::new(Mutex::new(Some(shutdown_tx)));

    let app = Router::new().route(
        "/callback",
        get(move |Query(params): Query<HashMap<String, String>>| {
            let tx_arc = shared_tx.clone();
            let sd_arc = shared_shutdown.clone();
            async move {
                let html = if let Some(err) = params.get("error") {
                    if let Ok(mut guard) = tx_arc.lock() {
                        if let Some(tx) = guard.take() {
                            let _ = tx.send(Err(err.clone()));
                        }
                    }
                    format!(
                        "<!doctype html><html><body style='font-family:system-ui;padding:40px;text-align:center'><h2>Sign-in failed</h2><p>{}</p><p>You may close this tab.</p></body></html>",
                        err
                    )
                } else if let Some(token) = params.get("token") {
                    let outcome = GoogleAuthOutcome {
                        token: token.clone(),
                        user: GoogleAuthUser {
                            id: params.get("id").cloned().unwrap_or_default(),
                            name: params.get("name").cloned().unwrap_or_else(|| "Google User".into()),
                            email: params.get("email").cloned().unwrap_or_default(),
                            role: params.get("role").cloned().unwrap_or_else(|| "creator".into()),
                        },
                    };
                    if let Ok(mut guard) = tx_arc.lock() {
                        if let Some(tx) = guard.take() {
                            let _ = tx.send(Ok(outcome));
                        }
                    }
                    "<!doctype html><html><body style='font-family:system-ui;padding:40px;text-align:center'><h2>✓ Signed in to Think Decision</h2><p>You can close this browser tab and return to the Think Decision desktop app.</p></body></html>".to_string()
                } else {
                    "<!doctype html><html><body style='font-family:system-ui;padding:40px;text-align:center'><h2>Invalid OAuth callback</h2></body></html>".to_string()
                };

                if let Ok(mut sd) = sd_arc.lock() {
                    if let Some(tx) = sd.take() {
                        let _ = tx.send(());
                    }
                }
                Html(html)
            }
        }),
    );

    tokio::spawn(async move {
        let _ = axum::serve(listener, app)
            .with_graceful_shutdown(async {
                let _ = shutdown_rx.await;
            })
            .await;
    });

    let base = server_url.trim_end_matches('/');
    let callback = format!("http://127.0.0.1:{port}/callback");
    let role_param = if role == "expert" { "expert" } else { "creator" };
    let auth_url = format!("{base}/auth/google?role={role_param}&desktop_redirect={callback}");
    open_system_browser(&auth_url)?;

    match tokio::time::timeout(Duration::from_secs(180), result_rx).await {
        Ok(Ok(res)) => res,
        Ok(Err(_)) => Err("Google sign-in was cancelled".into()),
        Err(_) => Err("Google sign-in timed out after 3 minutes".into()),
    }
}
