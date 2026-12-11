# Storybound Studio

Storybound Studio is a local-first desktop companion for managing the assets of a Storybound Godot project. The initial version indexes project files read-only, compares exact duplicates, encodes standalone image candidates, and stages reviews in a dry-run change queue.

## Browser development

Install Node.js 22 or newer and run:

```sh
npm ci
npm run dev -- --strictPort
npm test
npm run build
```

Open the Vite URL at port 5173. Browser development starts in **Demo workspace** with illustrative fixtures. Toggle **Use labelled development fixtures** in Settings to see an empty workspace. The browser supports local image encoding and candidate downloads. Project selection, scanning, native settings validation and native temporary output use Tauri. The Design system is available in development builds.

## Windows 11 desktop development

Install stable Rust with rustup using the MSVC toolchain, Visual Studio Build Tools with **Desktop development with C++** and a Windows SDK, Node.js 22+, and Microsoft Edge WebView2 Runtime. In PowerShell from the repository root:

```powershell
npm ci
npm run tauri dev
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build
```

Tauri writes installers under `src-tauri/target/release/bundle/`. Windows packaging remains unverified. In Cloud, the full Tauri check stops at missing GLib development metadata. GTK 3 and WebKitGTK 4.1 development packages are also absent. The Rust scanner, path validation and SQLite tests passed independently of Tauri.

In the desktop app select a directory containing a regular `project.godot` in **Settings**, save, then use **Scan project** on Overview. The Godot executable and an existing external archive directory are optional. Configuration and the rebuildable index live in `workspace.sqlite3` in Tauri's app-local data directory. Queued reviews and activity are session-scoped.

For the standalone optimiser, choose or drop one PNG, JPEG or WebP, generate a preview, then download the candidate in a browser or save it to a uniquely named file under the desktop system temporary directory. JPEG rejects images with transparency. Encoding uses browser codecs, so availability can vary by webview. Re-encoding can increase file size and can flatten animated inputs or strip metadata. Review the measured output and image before using it.

## Design

The approved HTML handoff supplied the charcoal palette, angular marker, asymmetric corners, grouped navigation and component styles. The app adds functional global search, file selection and live status feedback. The original theme archive and font binaries were not supplied. The UI uses Arial fallbacks. To install the original typefaces later, place licensed files and their licence notices under `public/fonts/`, and add local `@font-face` rules in `src/styles/tokens.css` for Mona Sans (200–950) and Elms Sans (100–900). The existing font stacks will pick them up.

See [Architecture](ARCHITECTURE.md), [Roadmap](ROADMAP.md) and [Storybound integration](STORYBOUND-INTEGRATION.md).
