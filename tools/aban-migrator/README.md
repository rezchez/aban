# Aban Migrator (`aban-migrator`)

Minimal Persian desktop app & CLI tool written in **Rust** for inspecting and converting **Hamoon** and **Holoo** SQL Server backups (`.bak`, `.zip`, `.Zip`, `AutoHoloo*`) into Aban's exact `v1.2` `.abn` backup format — keeping Aban's main server free of SQL Server.

## Features
- **Persian RTL GUI** (`eframe`/`egui` + embedded `DejaVuSans.ttf` + pure-Rust Persian contextual shaping)
- **Zero-SQL inspection**: immediately detects Hamoon / Holoo / Sepidar, database name, SQL Server version hint, `.mdf`/`.ldf` paths, and table mappings
- **Exact SQL Server conversion** via `tiberius` (pure Rust TDS driver):
  - `RESTORE FILELISTONLY` + temporary `RESTORE DATABASE WITH MOVE`
  - Extracts Accounts, Persons, Bank Accounts, Warehouses, Products, and Journal Documents/Lines
  - Normalizes Arabic `ي`/`ك` → Persian `ی`/`ک` and converts Jalali dates to ISO Gregorian dates
  - Always cleans up the temporary database and temp `.bak` file
  - Verifies `.abn` ZIP archive integrity and every JSONL line before finishing
- **Synced Progress Bar & ETA** (0–100%)
- **CLI Mode**: `--inspect`, `--convert`, `--test-conn`, `--version`, `--help`

## Installers (64-bit only)
- **Windows 64-bit**: `dist/aban-migrator-1.0.0-x64.msi`
- **Debian / Ubuntu (amd64)**: `dist/aban-migrator_1.0.0_amd64.deb`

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
