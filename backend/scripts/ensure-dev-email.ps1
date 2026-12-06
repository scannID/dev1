# Ensure local email stack for Keycloak invites (Admin Accounts + property Staff).
# 1) Starts Kode SMTP sink on :1025 if nothing is listening
# 2) Configures scanny realm SMTP + scanny email theme
#
# Usage:
#   .\ensure-dev-email.ps1
#   .\ensure-dev-email.ps1 -TestEmail someone@example.com

param(
    [string]$KeycloakUrl = 'http://localhost:8080',
    [string]$TestEmail = '',
    [switch]$SkipSmtpSink,
    [switch]$SkipConfigure
)

$ErrorActionPreference = 'Stop'
# backend/scripts -> repo root
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Test-PortListening([int]$Port) {
    try {
        $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
            Select-Object -First 1
        return $null -ne $c
    } catch {
        return $false
    }
}

Write-Host ''
Write-Host 'Ensuring Kode email component...' -ForegroundColor Cyan

# --- SMTP sink ---
if (-not $SkipSmtpSink) {
    if (Test-PortListening 1025) {
        Write-Host '  SMTP already listening on :1025' -ForegroundColor Yellow
    } else {
        $sink = Join-Path $Root '.dev\launchers\smtp-sink.cjs'
        if (-not (Test-Path $sink)) {
            throw "SMTP sink missing: $sink"
        }
        if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
            throw 'Node.js is required for the local SMTP sink (port 1025).'
        }
        Write-Host '  Starting Kode SMTP sink on :1025...'
        $launcherDir = Join-Path $Root '.dev\launchers'
        if (-not (Test-Path $launcherDir)) { New-Item -ItemType Directory -Path $launcherDir | Out-Null }
        $ps1 = Join-Path $launcherDir 'smtp-sink.ps1'
        @(
            "`$Host.UI.RawUI.WindowTitle = 'Kode SMTP Sink'"
            "Set-Location -LiteralPath '$Root'"
            "node '$sink'"
        ) | Set-Content -Path $ps1 -Encoding UTF8
        Start-Process powershell -ArgumentList @(
            '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', $ps1
        ) | Out-Null

        $deadline = (Get-Date).AddSeconds(15)
        while (-not (Test-PortListening 1025)) {
            if ((Get-Date) -gt $deadline) {
                throw 'SMTP sink did not start listening on :1025'
            }
            Start-Sleep -Milliseconds 400
        }
        Write-Host '  OK SMTP sink :1025' -ForegroundColor Green
    }
}

# --- Keycloak SMTP + theme ---
if (-not $SkipConfigure) {
    $ready = $false
    $deadline = (Get-Date).AddSeconds(60)
    while (-not $ready) {
        try {
            Invoke-WebRequest -Uri $KeycloakUrl -UseBasicParsing -TimeoutSec 3 | Out-Null
            $ready = $true
        } catch {
            if ((Get-Date) -gt $deadline) {
                throw "Keycloak not reachable at $KeycloakUrl - start the stack first (kode -All)."
            }
            Start-Sleep -Seconds 2
        }
    }

    $cfg = Join-Path $PSScriptRoot 'configure-keycloak-email.ps1'
    $cfgArgs = @{
        KeycloakUrl         = $KeycloakUrl
        Realm               = 'scanny'
        SmtpHost            = 'localhost'
        SmtpPort            = 1025
        SmtpFrom            = 'noreply@koddly.app'
        SmtpFromDisplayName = 'Koddly'
        EmailTheme          = 'scanny'
    }
    if ($TestEmail) { $cfgArgs['TestEmail'] = $TestEmail }
    & $cfg @cfgArgs
}

Write-Host 'Email component is up.' -ForegroundColor Green
Write-Host '  Invite emails land in the Kode SMTP Sink window (no real inbox in local/dev).'
Write-Host ''
