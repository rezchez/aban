#!/usr/bin/env bash
# Resolve and ensure Python >= 3.11 for aban-api (pyproject.toml requires-python).
# Used by deploy.sh and update.sh.

: "${ABAN_MIN_PYTHON_MAJOR:=3}"
: "${ABAN_MIN_PYTHON_MINOR:=11}"

if ! declare -F aban_python_version_ge >/dev/null 2>&1; then
  aban_python_version_ge() {
    local ver="${1#Python }"
    ver="${ver%% *}"
    local req_major="$2" req_minor="$3"
    local major minor
    IFS=. read -r major minor _ <<< "${ver}"
    major=${major:-0}
    minor=${minor:-0}
    if [[ "${major}" -gt "${req_major}" ]]; then
      return 0
    fi
    if [[ "${major}" -lt "${req_major}" ]]; then
      return 1
    fi
    [[ "${minor}" -ge "${req_minor}" ]]
  }
fi

if ! declare -F aban_python_cmd_version >/dev/null 2>&1; then
  aban_python_cmd_version() {
    local cmd="$1"
    "$cmd" --version 2>&1 | awk '{print $2}'
  }
fi

if ! declare -F aban_python_cmd_meets_minimum >/dev/null 2>&1; then
  aban_python_cmd_meets_minimum() {
    local cmd="$1" ver
    command -v "${cmd}" >/dev/null 2>&1 || return 1
    ver=$(aban_python_cmd_version "${cmd}")
    aban_python_version_ge "${ver}" "${ABAN_MIN_PYTHON_MAJOR}" "${ABAN_MIN_PYTHON_MINOR}"
  }
fi

if ! declare -F aban_resolve_backend_python >/dev/null 2>&1; then
  # Prints absolute path to a Python >= 3.11 interpreter.
  # Honors ABAN_PYTHON when it already meets the minimum.
  aban_resolve_backend_python() {
    local cmd ver path
    if [[ -n "${ABAN_PYTHON:-}" ]]; then
      if [[ -x "${ABAN_PYTHON}" ]] && aban_python_cmd_meets_minimum "${ABAN_PYTHON}"; then
        printf '%s' "${ABAN_PYTHON}"
        return 0
      fi
      return 1
    fi
    for cmd in python3.13 python3.12 python3.11 python3; do
      if aban_python_cmd_meets_minimum "${cmd}"; then
        path=$(command -v "${cmd}")
        ABAN_PYTHON="${path}"
        printf '%s' "${path}"
        return 0
      fi
    done
    return 1
  }
fi

if ! declare -F aban_install_backend_python_packages >/dev/null 2>&1; then
  # Ubuntu 22.04 ships python3=3.10; install python3.11 from official repos.
  aban_install_backend_python_packages() {
    if aban_resolve_backend_python >/dev/null 2>&1; then
      return 0
    fi
    if ! command -v apt-get >/dev/null 2>&1; then
      return 1
    fi
    export DEBIAN_FRONTEND=noninteractive
    local minor pkgs=()
    for minor in 12 11; do
      pkgs=("python3.${minor}" "python3.${minor}-venv" "python3.${minor}-dev")
      if apt-get install -y "${pkgs[@]}"; then
        if command -v "python3.${minor}" >/dev/null 2>&1; then
          return 0
        fi
      fi
    done
    return 1
  }
fi

if ! declare -F aban_ensure_backend_python >/dev/null 2>&1; then
  aban_ensure_backend_python() {
    if aban_resolve_backend_python >/dev/null 2>&1; then
      return 0
    fi
    aban_install_backend_python_packages || return 1
    aban_resolve_backend_python >/dev/null 2>&1
  }
fi

if ! declare -F aban_ensure_backend_venv >/dev/null 2>&1; then
  # Create api_dir/.venv with the given interpreter; recreate if Python < minimum.
  # Returns: 0 = ok, 1 = error. Sets ABAN_VENV_RECREATED=1 when venv was rebuilt.
  aban_ensure_backend_venv() {
    local api_dir="$1" python_bin="$2"
    local venv_dir="${api_dir}/.venv"
    local venv_py="${venv_dir}/bin/python"
    ABAN_VENV_RECREATED=0

    if [[ ! -x "${python_bin}" ]]; then
      return 1
    fi
    if ! aban_python_cmd_meets_minimum "${python_bin}"; then
      return 1
    fi

    if [[ -d "${venv_dir}" ]] && [[ -x "${venv_py}" ]]; then
      local venv_ver
      venv_ver=$(aban_python_cmd_version "${venv_py}")
      if ! aban_python_version_ge "${venv_ver}" "${ABAN_MIN_PYTHON_MAJOR}" "${ABAN_MIN_PYTHON_MINOR}"; then
        rm -rf "${venv_dir}"
        ABAN_VENV_RECREATED=1
      fi
    fi

    if [[ ! -d "${venv_dir}" ]]; then
      "${python_bin}" -m venv "${venv_dir}" || return 1
      ABAN_VENV_RECREATED=1
    fi
    [[ -x "${venv_py}" ]]
  }
fi
