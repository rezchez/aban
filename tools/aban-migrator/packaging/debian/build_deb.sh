#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
PKG_NAME="aban-migrator"
VERSION="1.1.0"
ARCH="amd64"
BUILD_ROOT="${PROJECT_DIR}/target/deb-build/${PKG_NAME}_${VERSION}_${ARCH}"
OUT_DEB="${PROJECT_DIR}/dist/${PKG_NAME}_${VERSION}_${ARCH}.deb"
BIN_PATH="${PROJECT_DIR}/target/release/${PKG_NAME}"

if [[ ! -f "${BIN_PATH}" ]]; then
  echo "Building release binary for Linux (${ARCH})..."
  (cd "${PROJECT_DIR}" && cargo build --release)
fi

rm -rf "${BUILD_ROOT}"
mkdir -p \
  "${BUILD_ROOT}/DEBIAN" \
  "${BUILD_ROOT}/usr/bin" \
  "${BUILD_ROOT}/usr/share/applications" \
  "${BUILD_ROOT}/usr/share/icons/hicolor/256x256/apps" \
  "${BUILD_ROOT}/usr/share/icons/hicolor/48x48/apps" \
  "${PROJECT_DIR}/dist"

install -m 0755 "${BIN_PATH}" "${BUILD_ROOT}/usr/bin/${PKG_NAME}"
install -m 0644 "${PROJECT_DIR}/assets/icon.png" "${BUILD_ROOT}/usr/share/icons/hicolor/256x256/apps/${PKG_NAME}.png"
install -m 0644 "${PROJECT_DIR}/assets/icon_48.png" "${BUILD_ROOT}/usr/share/icons/hicolor/48x48/apps/${PKG_NAME}.png"

cat > "${BUILD_ROOT}/usr/share/applications/${PKG_NAME}.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Aban Migrator
Name[fa]=مبدل بکاپ آبان
Comment=Convert Hamoon and Holoo SQL Server backups to Aban (.abn)
Comment[fa]=تبدیل بکاپ نرم‌افزارهای هامون و هلو به فرمت .abn آبان
Exec=/usr/bin/${PKG_NAME} %f
Icon=${PKG_NAME}
Terminal=false
Categories=Office;Finance;Utility;
StartupNotify=true
EOF
chmod 0644 "${BUILD_ROOT}/usr/share/applications/${PKG_NAME}.desktop"

INSTALLED_SIZE="$(du -sk "${BUILD_ROOT}/usr" | awk '{print $1}')"

cat > "${BUILD_ROOT}/DEBIAN/control" <<EOF
Package: ${PKG_NAME}
Version: ${VERSION}
Section: utils
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_SIZE}
Depends: libc6, libgcc-s1, libgl1, libx11-6, libxcb1, libxkbcommon0, libgtk-3-0
Maintainer: Aban Team <support@zarfolio.ir>
Description: Aban Accounting Migrator (Hamoon & Holoo to .abn)
 Minimal Persian desktop tool and CLI utility for inspecting and converting
 Hamoon and Holoo SQL Server backups (.bak / .zip) into Aban (.abn) archives.
EOF
chmod 0644 "${BUILD_ROOT}/DEBIAN/control"

dpkg-deb --root-owner-group --build "${BUILD_ROOT}" "${OUT_DEB}"
echo "Built Debian package: ${OUT_DEB}"
