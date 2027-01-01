// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn prepare_for_update() {
    kill_alf_backend();
}

#[cfg(target_os = "windows")]
fn kill_alf_backend() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let _ = std::process::Command::new("taskkill")
        .args(["/F", "/T", "/IM", "alf-backend.exe"])
        .creation_flags(CREATE_NO_WINDOW)
        .status();
    // Wait until Windows actually releases the executable file lock (up to ~5s)
    for _ in 0..30 {
        let out = std::process::Command::new("tasklist")
            .args(["/FI", "IMAGENAME eq alf-backend.exe", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        let still_running = out
            .map(|o| String::from_utf8_lossy(&o.stdout).to_lowercase().contains("alf-backend.exe"))
            .unwrap_or(false);
        if !still_running {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(150));
    }
    std::thread::sleep(std::time::Duration::from_millis(300));
}

#[cfg(not(target_os = "windows"))]
fn kill_alf_backend() {}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    use tauri::{Emitter, Manager};
    use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut, ShortcutState};

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed
                        && shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::Space)
                    {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.unminimize();
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                        let _ = app.emit("alf://quick-voice", ());
                    }
                })
                .build(),
        )
        .setup(|app| {
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space);
            if let Err(err) = app.global_shortcut().register(shortcut) {
                eprintln!("[GlobalShortcut] Impossible d'enregistrer Ctrl+Alt+Space: {}", err);
            }
            Ok(())
        })
        .on_window_event(|_window, event| {
            if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                kill_alf_backend();
            }
        })
        .invoke_handler(tauri::generate_handler![greet, prepare_for_update])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app_handle, event| {
        if matches!(event, tauri::RunEvent::Exit | tauri::RunEvent::ExitRequested { .. }) {
            kill_alf_backend();
        }
    });
}