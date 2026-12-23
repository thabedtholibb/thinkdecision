# Think Decision Desktop (Rust + Tauri v2 + SQLite)

Installable native desktop application for **Windows** (`.msi` / `.exe`) and **macOS** (`.dmg` / `.app`) powered by:
- **`crates/thinkdecision-core`**: Pure Rust MCDM math engine (AHP, Fuzzy AHP, ANP, Fuzzy ANP, ISM, MICMAC, AIJ/AIP).
- **`crates/thinkdecision-storage`**: Local-first SQLite repository + offline `.tdec` / `.tdec-resp` collaboration exchange with SHA-256 verification.
- **`desktop/ui`**: Offline Vite/React bundle sharing `frontend/src/` (EN default / ID bilingual) with a dual-mode Transport Adapter (`local` SQLite via Tauri IPC or `online` HTTP API).
- **`desktop/src-tauri`**: Tauri v2 native shell, optional Cloud Sync (`reqwest`), and optional Local LAN FGD/Workshop server (`axum`).

## Local Development Prerequisites

1. **Node.js 20+** (already installed if you run the web backend).
2. **Rust toolchain (`rustup`)**:
   - Windows: install from [rustup.rs](https://rustup.rs/) + Visual Studio C++ Build Tools (Desktop development with C++).
   - macOS: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh` + `xcode-select --install`.
3. **Tauri CLI**: `cargo install tauri-cli --version "^2"`

## Commands

```bash
# 1. Run pure Rust MCDM & SQLite offline-exchange tests
cargo test -p thinkdecision-core -p thinkdecision-storage

# 2. Install & build the offline Vite frontend
npm --prefix desktop/ui install
npm --prefix desktop/ui run build

# 3. Launch desktop app in dev mode
cd desktop/src-tauri && cargo tauri dev

# 4. Build native installer (.msi/.exe on Windows, .dmg on macOS)
cd desktop/src-tauri && cargo tauri build
```

## Cross-Platform Releases

Push a version tag (e.g. `git tag v0.1.0 && git push origin v0.1.0`) or trigger `.github/workflows/release-desktop.yml` manually in GitHub Actions to build Windows and macOS installers automatically as a draft GitHub Release.
