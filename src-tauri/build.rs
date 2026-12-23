//! The build of the app's core. The commands of `commands.in` are made permissions of the
//! app's own, so that a window reaches a command only where `capabilities/` grants it, and
//! reaches nothing of Tauri's.

const COMMANDS: &[&str] = include!("commands.in");

fn main() {
    println!("cargo:rerun-if-changed=commands.in");
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("the build of Zemp Desktop's core");
}
