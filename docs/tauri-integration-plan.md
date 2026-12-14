# Tauri 2 Desktop Integration Plan (QT ERP)

## 1. Prerequisites (Pending Installation)
- **Rust toolchain:** `rustup`, `rustc`, `cargo` (`Rustlang.Rustup`)
- **Windows C++ Build Tools:** Visual Studio 2022 Build Tools with Desktop Development with C++ workload (`Microsoft.VisualStudio.2022.BuildTools`)
- **WebView2 Runtime:** Already installed (`158.0.4370.61`)

## 2. Planned Tauri 2 Configuration (`src-tauri/`)
- Initialize Tauri 2 inside `D:\QT-ERP\frontend` (creating `src-tauri/`):
  - `tauri.conf.json`:
    - `productName`: `"QT ERP"`
    - `identifier`: `"com.qualitytraders.qterp"`
    - `build.beforeDevCommand`: `"npm run dev"`
    - `build.devUrl`: `"http://127.0.0.1:5173"`
    - `build.beforeBuildCommand`: `"npm run build"`
    - `build.frontendDist`: `"../dist"`
    - `app.windows[0]`: `title: "QT ERP — Quality Traders"`, `width: 1280`, `height: 800`, `minWidth: 1024`, `minHeight: 700`
- **Security / CSP:** Restrict `csp` to `default-src 'self'; connect-src 'self' http://127.0.0.1:8000 http://localhost:8000 http://*:8000;` (or configured shop server origin) so WebView2 cannot load arbitrary external scripts.

## 3. Backend Startup & Desktop-to-API Communication Strategy
- **Development PC (Single-Machine Mode):**
  - FastAPI runs locally on `127.0.0.1:8000` (started via dev script or Tauri sidecar/service in production).
  - Tauri WebView2 loads the React UI and communicates with FastAPI over HTTP/JSON (`VITE_API_BASE_URL`).
- **Dedicated Shop Server (4–10 Concurrent Users):**
  - FastAPI + PostgreSQL run on the dedicated shop LAN server (e.g., `http://192.168.1.10:8000`).
  - Each Windows desktop client runs the Tauri 2 `.msi`/`.exe` installer pointing `VITE_API_BASE_URL` (or runtime server URL setting) to the shop server — zero direct PostgreSQL connections from clients.

## 4. Packaging
- `npm run tauri build` produces Windows `.msi` and NSIS `.exe` installers using WebView2 Evergreen Bootstrapper.
- Note for Windows Application Control: release binaries and sidecars should be code-signed before shop-wide deployment.
