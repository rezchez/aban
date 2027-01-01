#![cfg_attr(all(target_os = "windows", not(debug_assertions)), windows_subsystem = "windows")]

mod abn_writer;
mod converter;
mod gui;
mod inspector;
mod mdf_reader;
mod model;
mod rtl;

use crate::converter::{convert_backup_blocking, convert_direct_blocking, test_connection_blocking};
use crate::inspector::inspect_backup;
use crate::model::SqlConfig;
use std::path::PathBuf;
use std::process::ExitCode;

fn print_help() {
    println!(
        "aban-migrator {} — Convert Hamoon & Holoo SQL Server backups to Aban (.abn) WITHOUT SQL Server\n\n\
USAGE:\n  \
  aban-migrator                                        Launch minimal Persian GUI\n  \
  aban-migrator --inspect <file>                       Inspect backup & real row counts (no SQL Server)\n  \
  aban-migrator --convert <file> --out <out.abn>       Convert directly to .abn (no SQL Server required!)\n  \
  aban-migrator --convert <file> --out <out.abn> --use-mssql [--host ...] [--port 1433] [--user sa] [--pass <pwd>]\n  \
  aban-migrator --test-conn [--host 127.0.0.1] [--port 1433] [--user sa] [--pass <pwd>]\n  \
  aban-migrator --version                              Print version\n  \
  aban-migrator --help                                 Print this help",
        env!("CARGO_PKG_VERSION")
    );
}

fn parse_sql_cfg(args: &[String]) -> SqlConfig {
    let mut cfg = SqlConfig::default();
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--host" if i + 1 < args.len() => {
                cfg.host = args[i + 1].clone();
                i += 1;
            }
            "--port" if i + 1 < args.len() => {
                if let Ok(p) = args[i + 1].parse::<u16>() {
                    cfg.port = p;
                }
                i += 1;
            }
            "--user" if i + 1 < args.len() => {
                cfg.username = args[i + 1].clone();
                i += 1;
            }
            "--pass" if i + 1 < args.len() => {
                cfg.password = args[i + 1].clone();
                i += 1;
            }
            "--server-dir" if i + 1 < args.len() => {
                cfg.server_backup_dir = args[i + 1].clone();
                i += 1;
            }
            "--no-trust-cert" => {
                cfg.trust_cert = false;
            }
            _ => {}
        }
        i += 1;
    }
    cfg
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();

    if args.is_empty() {
        return match gui::run_gui(None) {
            Ok(()) => ExitCode::SUCCESS,
            Err(e) => {
                eprintln!("GUI error: {e}");
                ExitCode::FAILURE
            }
        };
    }

    match args[0].as_str() {
        "--help" | "-h" => {
            print_help();
            ExitCode::SUCCESS
        }
        "--version" | "-V" => {
            println!("aban-migrator {}", env!("CARGO_PKG_VERSION"));
            ExitCode::SUCCESS
        }
        "--inspect" => {
            let Some(path_str) = args.get(1) else {
                eprintln!("Missing backup file path after --inspect");
                return ExitCode::FAILURE;
            };
            match inspect_backup(PathBuf::from(path_str).as_path()) {
                Ok(preview) => {
                    match serde_json::to_string_pretty(&preview) {
                        Ok(json) => println!("{json}"),
                        Err(e) => {
                            eprintln!("JSON error: {e}");
                            return ExitCode::FAILURE;
                        }
                    }
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("Inspect failed: {e:#}");
                    ExitCode::FAILURE
                }
            }
        }
        "--test-conn" => {
            let cfg = parse_sql_cfg(&args[1..]);
            match test_connection_blocking(&cfg) {
                Ok(ver) => {
                    println!("OK: {ver}");
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("Connection failed: {e:#}");
                    ExitCode::FAILURE
                }
            }
        }
        "--convert" => {
            let Some(input_str) = args.get(1) else {
                eprintln!("Missing backup file path after --convert");
                return ExitCode::FAILURE;
            };
            let out_path = args
                .windows(2)
                .find(|w| w[0] == "--out")
                .map(|w| PathBuf::from(&w[1]));
            let Some(out_path) = out_path else {
                eprintln!("Missing --out <path.abn>");
                return ExitCode::FAILURE;
            };
            let preview = match inspect_backup(PathBuf::from(input_str).as_path()) {
                Ok(p) => p,
                Err(e) => {
                    eprintln!("Inspect failed: {e:#}");
                    return ExitCode::FAILURE;
                }
            };
            let use_mssql = args.iter().any(|a| a == "--use-mssql");
            let conv_res = if use_mssql {
                let cfg = parse_sql_cfg(&args[2..]);
                convert_backup_blocking(&preview, &out_path, &cfg, |upd| {
                    println!("[{:3}%] {}", upd.percent, upd.message);
                })
            } else {
                convert_direct_blocking(&preview, &out_path, |upd| {
                    println!("[{:3}%] {}", upd.percent, upd.message);
                })
            };
            match conv_res {
                Ok(res) => {
                    println!(
                        "{}",
                        serde_json::to_string_pretty(&res).unwrap_or_default()
                    );
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("Convert failed: {e:#}");
                    ExitCode::FAILURE
                }
            }
        }
        other => {
            // If user double-clicked or opened a file directly with aban-migrator, launch GUI.
            let p = PathBuf::from(other);
            if p.exists() {
                return match gui::run_gui(Some(p)) {
                    Ok(()) => ExitCode::SUCCESS,
                    Err(e) => {
                        eprintln!("GUI error: {e}");
                        ExitCode::FAILURE
                    }
                };
            }
            eprintln!("Unknown argument: {other}");
            print_help();
            ExitCode::FAILURE
        }
    }
}
