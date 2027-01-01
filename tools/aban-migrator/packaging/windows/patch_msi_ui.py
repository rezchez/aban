#!/usr/bin/env python3
"""Patch and strictly validate MSI UI tables produced by wixl 0.103.

Fixes Windows Installer Error 2834 ("The next pointers on the dialog do not form a single loop")
for dialogs containing PathEdit / DirectoryCombo / DirectoryList / ErrorText controls that
wixl 0.103 omits from the Control_Next tab cycle.
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from typing import Dict, List


def export_table(msi_path: str, table: str) -> tuple[List[str], List[str], List[str], List[List[str]]]:
    raw = subprocess.check_output(["msiinfo", "export", msi_path, table], text=True)
    lines = [l.rstrip("\r\n") for l in raw.splitlines()]
    if len(lines) < 3:
        raise RuntimeError(f"Unexpected export format for table {table}")
    header = lines[0].split("\t")
    types = lines[1].split("\t")
    pkey = lines[2].split("\t")
    rows = [l.split("\t") for l in lines[3:]]
    # Pad short rows so every row matches header length
    for r in rows:
        while len(r) < len(header):
            r.append("")
    return header, types, pkey, rows


def format_idt(header: List[str], types: List[str], pkey: List[str], rows: List[List[str]]) -> str:
    out = [
        "\t".join(header),
        "\t".join(types),
        "\t".join(pkey),
    ]
    for r in rows:
        out.append("\t".join(r))
    return "\r\n".join(out) + "\r\n"


def validate_msi(msi_path: str) -> None:
    d_hdr, _, _, d_rows = export_table(msi_path, "Dialog")
    c_hdr, _, _, c_rows = export_table(msi_path, "Control")
    ce_hdr, _, _, ce_rows = export_table(msi_path, "ControlEvent")

    d_idx = {k: i for i, k in enumerate(d_hdr)}
    c_idx = {k: i for i, k in enumerate(c_hdr)}
    ce_idx = {k: i for i, k in enumerate(ce_hdr)}

    by_dlg: Dict[str, Dict[str, List[str]]] = {}
    for r in c_rows:
        by_dlg.setdefault(r[c_idx["Dialog_"]], {})[r[c_idx["Control"]]] = r

    errors: List[str] = []
    dialog_names = set()
    for d in d_rows:
        name = d[d_idx["Dialog"]]
        dialog_names.add(name)
        first = d[d_idx["Control_First"]]
        default_ctrl = d[d_idx["Control_Default"]]
        cancel_ctrl = d[d_idx["Control_Cancel"]]
        cmap = by_dlg.get(name, {})

        # 1. Control_First, Control_Default, Control_Cancel must exist
        if first not in cmap:
            errors.append(f"Dialog {name}: Control_First={first!r} not found")
            continue
        if default_ctrl and default_ctrl not in cmap:
            errors.append(f"Dialog {name}: Control_Default={default_ctrl!r} not found")
        if cancel_ctrl and cancel_ctrl not in cmap:
            errors.append(f"Dialog {name}: Control_Cancel={cancel_ctrl!r} not found")

        # 2. Control_Next starting from Control_First must form a single closed loop (Error 2834)
        visited: List[str] = []
        cur = first
        while cur and cur not in visited:
            visited.append(cur)
            if cur not in cmap:
                errors.append(f"Dialog {name}: Control_Next points to missing control {cur!r}")
                break
            cur = cmap[cur][c_idx["Control_Next"]]
        if cur != first:
            errors.append(
                f"Dialog {name}: ERROR 2834 broken tab loop (first={first!r}, walk={visited}, ended_at={cur!r})"
            )

        # 3. Every interactive control with Control_Next set must reference an existing control
        for cname, crow in cmap.items():
            nxt = crow[c_idx["Control_Next"]]
            if nxt and nxt not in cmap:
                errors.append(f"Dialog {name}.{cname}: Control_Next={nxt!r} missing")

    # 4. Every ControlEvent dialog/control and NewDialog/SpawnDialog target must exist
    for ce in ce_rows:
        dlg = ce[ce_idx["Dialog_"]]
        ctrl = ce[ce_idx["Control_"]]
        evt = ce[ce_idx["Event"]]
        arg = ce[ce_idx["Argument"]]
        if dlg not in by_dlg or ctrl not in by_dlg[dlg]:
            errors.append(f"ControlEvent references missing {dlg}.{ctrl}")
        if evt in ("NewDialog", "SpawnDialog", "SpawnWaitDialog") and arg not in dialog_names:
            errors.append(f"ControlEvent {dlg}.{ctrl} {evt} references missing dialog {arg!r}")

    if errors:
        print("MSI VALIDATION FAILED:", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        sys.exit(1)

    print(f"MSI UI validation OK: {len(d_rows)} dialogs, all Control_Next loops closed, all events valid.")


def patch_msi(msi_path: str) -> None:
    # Explicit tab loops for dialogs where wixl 0.103 drops controls from Control_Next
    tab_loops: Dict[str, List[str]] = {
        "AbanInstallDirDlg": ["Folder", "ChangeFolder", "Back", "Next", "Cancel"],
        "AbanBrowseDlg": ["DirectoryCombo", "DirectoryList", "PathEdit", "OK", "Cancel"],
        "ErrorDlg": ["ErrorText", "Y", "A", "C", "I", "N", "O", "R"],
        "WaitForCostingDlg": ["Return"],
    }

    d_hdr, d_types, d_pkey, d_rows = export_table(msi_path, "Dialog")
    c_hdr, c_types, c_pkey, c_rows = export_table(msi_path, "Control")
    d_idx = {k: i for i, k in enumerate(d_hdr)}
    c_idx = {k: i for i, k in enumerate(c_hdr)}

    # Update Dialog.Control_First
    for d in d_rows:
        name = d[d_idx["Dialog"]]
        if name in tab_loops:
            d[d_idx["Control_First"]] = tab_loops[name][0]

    # Build next pointers map and clear stale pointers on patched dialogs
    next_map: Dict[tuple[str, str], str] = {}
    for dlg, order in tab_loops.items():
        for i, ctrl in enumerate(order):
            next_map[(dlg, ctrl)] = order[(i + 1) % len(order)]

    for c in c_rows:
        dlg = c[c_idx["Dialog_"]]
        ctrl = c[c_idx["Control"]]
        if dlg in tab_loops:
            c[c_idx["Control_Next"]] = next_map.get((dlg, ctrl), "")

    # Ensure Dialog.AbanInstallDirDlg and AbanBrowseDlg keep non-tabbable static controls with empty Next
    with tempfile.TemporaryDirectory() as td:
        dlg_idt = os.path.join(td, "Dialog.idt")
        ctrl_idt = os.path.join(td, "Control.idt")
        with open(dlg_idt, "w", encoding="utf-8", newline="") as f:
            f.write(format_idt(d_hdr, d_types, d_pkey, d_rows))
        with open(ctrl_idt, "w", encoding="utf-8", newline="") as f:
            f.write(format_idt(c_hdr, c_types, c_pkey, c_rows))

        subprocess.check_call(["msibuild", msi_path, "-i", dlg_idt, ctrl_idt])

    validate_msi(msi_path)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(f"Usage: {sys.argv[0]} <path/to/installer.msi>", file=sys.stderr)
        sys.exit(2)
    patch_msi(sys.argv[1])
