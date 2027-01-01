# Aban Migrator (`aban-migrator` v1.1.0)

Minimal Persian desktop app & CLI tool written in **Rust** for inspecting and converting **Hamoon** and **Holoo** SQL Server backups (`.bak`, `.zip`, `.Zip`, `AutoHoloo*`) directly into Aban's exact `v1.2` `.abn` backup format — **with ZERO SQL Server, Docker, or ODBC installation required**.

## Features
- **100% Standalone (Zero SQL Server)**: pure-Rust MTF/MDF 8KB page reader (`src/mdf_reader.rs`) using SQL Server `sysrscols` physical column offsets and Windows-1256 Persian decoding
- **Verified double-entry balance**: checks every document debit/credit sum automatically
- **Persian RTL GUI** (`eframe`/`egui` + embedded `DejaVuSans.ttf` + pure-Rust Persian contextual shaping)
- **Live preview**: shows detected software, database name, and exact real row counts before converting
- **Synced Progress Bar & ETA** (0–100%)
- **CLI Mode**: `--inspect`, `--convert`, `--version`, `--help` (and optional `--use-mssql` fallback for compressed/encrypted backups)

## Installers (64-bit only, v1.1.0)
- **Windows 64-bit**: `aban-migrator-1.1.0-x64.msi` (interactive destination folder picker, desktop shortcut icon, launch confirmation checkbox on Finish)
- **Debian / Ubuntu (amd64)**: `aban-migrator_1.1.0_amd64.deb`

## Building
```bash
# Unit tests
cargo test

# Linux release binary + Debian .deb
cargo build --release
./packaging/debian/build_deb.sh

# Windows 64-bit cross-compile + .msi (requires mingw-w64 + wixl)
rustup target add x86_64-pc-windows-gnu
cargo build --release --target x86_64-pc-windows-gnu
./packaging/windows/build_msi.sh
```
