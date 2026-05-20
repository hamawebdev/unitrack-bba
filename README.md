# UniTrack — University Deployment & Module Tracking System

An offline-first **desktop application** for tracking academic module progress,
delays, committee meetings, official meeting minutes, and alerts — with
role-based access control.

Built with **Tauri 2** (Rust) + **Next.js 16** (static export) + **SQLite**.
All data stays local on the machine; no internet connection is required.

---

## Prerequisites

You need three things on every platform — **Bun**, the **Rust toolchain**, and a
set of **OS build dependencies**. Follow the section for your operating system.

### Linux (Ubuntu / Debian)

1. **System libraries** (Tauri needs WebKitGTK and friends):

   ```bash
   sudo apt update
   sudo apt install -y \
     libwebkit2gtk-4.1-dev \
     build-essential \
     curl wget file \
     libxdo-dev \
     libssl-dev \
     libayatana-appindicator3-dev \
     librsvg2-dev
   ```

2. **Rust** (stable toolchain via rustup):

   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
   . "$HOME/.cargo/env"
   ```

3. **Bun** (skip if `bun --version` already works):

   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```

### Windows (10 / 11)

1. **Microsoft C++ Build Tools** — required to compile Rust.
   Install "Visual Studio Build Tools" and tick the **"Desktop development with
   C++"** workload:

   ```powershell
   winget install --id Microsoft.VisualStudio.2022.BuildTools -e
   ```

   (or download from <https://visualstudio.microsoft.com/visual-cpp-build-tools/>)

2. **WebView2 Runtime** — already present on Windows 11 and most Windows 10.
   If missing, install the "Evergreen WebView2 Runtime" from
   <https://developer.microsoft.com/microsoft-edge/webview2/>.

3. **Rust** (stable toolchain via rustup):

   ```powershell
   winget install --id Rustlang.Rustup -e
   ```

   (or download `rustup-init.exe` from <https://rustup.rs>)

4. **Bun**:

   ```powershell
   powershell -c "irm bun.sh/install.ps1 | iex"
   ```

> After installing Rust, **open a new terminal** so `cargo` is on your `PATH`.
> Verify with `cargo --version` and `bun --version`.

---

## Install dependencies

From this directory (`apps/unitrack`), run once:

```bash
bun install
```

This installs the JavaScript dependencies for the whole workspace.

---

## Run the app (development)

```bash
bun run tauri dev
```

A desktop window titled **UniTrack** opens.

- The **first launch is slow** (2–10 minutes) — Rust compiles every crate.
  Subsequent launches are fast.
- The Next.js frontend hot-reloads on save; Rust changes trigger a rebuild.

---

## Build a desktop installer (production)

```bash
bun run tauri build
```

The installer is written to `src-tauri/target/release/bundle/`:

| Platform | Output |
| -------- | ------ |
| Linux    | `.deb`, `.rpm`, `.AppImage` |
| Windows  | `.msi`, `.exe` (NSIS) |

---

## First login

The app ships with a seeded administrator account:

| Field    | Value                  |
| -------- | ---------------------- |
| Email    | `admin@unitrack.local` |
| Password | `admin123`             |

Sign in at the login screen and you land on the dashboard as **Admin**. From
there, create other users (Coordinator / Teacher / Viewer), academic years,
modules, meetings, and reports.

> **Security note:** `admin123` is a built-in test password. Change it (or edit
> `src-tauri/migrations/0002_seed_admin.sql`) before any real deployment.
> Staff accounts you create from the UI have **no** password — each person sets
> their own at first login via the setup screen.

---

## Roles

| Role        | Access |
| ----------- | ------ |
| Admin       | Everything, including user management |
| Coordinator | Academics, modules, meetings, reports, exports |
| Teacher     | Edits progress for their own modules; reads everything else |
| Viewer      | Read-only |

---

## Useful commands

| Command                   | Description |
| ------------------------- | ----------- |
| `bun run tauri dev`       | Run the desktop app in development |
| `bun run tauri build`     | Build a distributable installer |
| `bun run check-types`     | TypeScript type-check |
| `bun run lint`            | Lint the frontend |
| `bun run dev`             | Run only the Next.js frontend on port 1420 *(see note below)* |

> `bun run dev` alone opens the UI in a browser, but **login will fail** — the
> SQLite database is provided by the Tauri runtime. Always use `tauri dev` to
> run the real app.

---

## Project structure

```
apps/unitrack/
├── app/                  Next.js routes (login, setup, dashboard, modules, …)
├── components/           Shared UI (sidebar, header, dialogs) + shadcn/ui
├── lib/
│   ├── auth/             RBAC, session context, Argon2 wrappers
│   ├── db/               SQLite data-access layer (tauri-plugin-sql)
│   ├── domain/           Progress formula, delay severity, alerts engine
│   └── export/           CSV export
└── src-tauri/            Rust desktop shell
    ├── src/              lib.rs (app + plugins), auth.rs (Argon2 commands)
    └── migrations/       SQLite schema + seed data
```

---

## Resetting the database

The SQLite file is created in the OS app-data directory on first launch.
To wipe all data and re-seed from scratch, delete it:

- **Linux:** `~/.config/com.unitrack.app/unitrack.db` (also `~/.local/share/com.unitrack.app/`)
- **Windows:** `%APPDATA%\com.unitrack.app\unitrack.db`

```bash
# Linux — remove the database and its WAL files
find ~/.config ~/.local/share -name 'unitrack.db*' -delete
```

The next launch recreates the database and re-applies the seed data.
