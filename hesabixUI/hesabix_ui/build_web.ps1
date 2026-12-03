$env:FLUTTER_SUPPRESS_ANALYTICS = 'true'
$proc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c flutter build web --release --no-pub --no-wasm-dry-run" -RedirectStandardOutput "build_output.log" -RedirectStandardError "build_error.log" -PassThru -NoNewWindow
Start-Sleep -Seconds 8
while (-not $proc.HasExited) {
    Start-Sleep -Seconds 2
    Get-Process -Name "git*" -ErrorAction SilentlyContinue | Where-Object {
        try {
            (New-TimeSpan -Start $_.StartTime -End (Get-Date)).TotalSeconds -gt 5
        } catch { $false }
    } | Stop-Process -Force -ErrorAction SilentlyContinue
}
$proc.WaitForExit()
if (Test-Path "build_output.log") { Get-Content "build_output.log" -Tail 20 }
if (Test-Path "build_error.log") { Get-Content "build_error.log" -Tail 20 }
Write-Host "Build exit code: $($proc.ExitCode)"
