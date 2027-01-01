#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TARGET="x86_64-pc-windows-gnu"
VERSION="1.1.0"
EXE_PATH="${PROJECT_DIR}/target/${TARGET}/release/aban-migrator.exe"
OUT_MSI="${PROJECT_DIR}/dist/aban-migrator-${VERSION}-x64.msi"

if [[ ! -f "${EXE_PATH}" ]]; then
  echo "Cross-compiling Windows 64-bit binary (${TARGET})..."
  (cd "${PROJECT_DIR}" && cargo build --release --target "${TARGET}")
fi

mkdir -p "${PROJECT_DIR}/dist"
(cd "${SCRIPT_DIR}" && wixl -v -a x64 --ext ui -o "${OUT_MSI}" aban-migrator.wxs)
python3 "${SCRIPT_DIR}/patch_msi_ui.py" "${OUT_MSI}"
echo "Built and validated Windows 64-bit MSI installer: ${OUT_MSI}"
