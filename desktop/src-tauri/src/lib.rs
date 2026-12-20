use serde::Serialize;

#[derive(Serialize)]
struct DesktopInfo {
    version: &'static str,
    platform: &'static str,
    arch: &'static str,
}

#[tauri::command]
fn rikuy_desktop_info() -> DesktopInfo {
    DesktopInfo {
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![rikuy_desktop_info])
        .run(tauri::generate_context!())
        .expect("error while running Rikuy desktop");
}
