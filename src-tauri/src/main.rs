#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(any(feature = "steam", feature = "steam-qa"))]
mod steam;

#[tauri::command]
fn center_game_cursor(window: tauri::WebviewWindow) -> Result<bool, String> {
    // Background UI tests exercise the camera without moving the system pointer.
    if std::env::var_os("SLIMEFABLE_QA_NO_CURSOR_WARP").is_some()
        || !window.is_focused().map_err(|e| e.to_string())?
    {
        return Ok(false);
    }
    let size = window.inner_size().map_err(|e| e.to_string())?;
    window
        .set_cursor_position(tauri::PhysicalPosition::new(
            size.width / 2,
            size.height / 2,
        ))
        .map_err(|e| e.to_string())?;
    Ok(true)
}

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(any(feature = "steam", feature = "steam-qa"))]
    let builder = steam::attach(builder);
    builder
        .invoke_handler(tauri::generate_handler![center_game_cursor])
        .setup(|app| {
            let config = &app.config().app.windows[0];
            let window = tauri::WebviewWindowBuilder::from_config(app, config)?;
            #[cfg(feature = "steam-qa")]
            let window = window.initialization_script(
                "Element.prototype.requestPointerLock=()=>Promise.resolve();",
            );
            window
                // WKWebView needs a download delegate for the game's JSON backup links.
                .on_download(|_, event| match event {
                    tauri::webview::DownloadEvent::Requested { url, .. } => url.scheme() == "blob",
                    _ => true,
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("SlimeFable could not start");
}
