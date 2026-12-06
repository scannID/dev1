# Configure Keycloak realm SMTP + email theme for invite / verify / reset mails.
# Same path used by Admin Accounts and property Staff invites (executeActionsEmail).
#
# Usage:
#   .\configure-keycloak-email.ps1
#   .\configure-keycloak-email.ps1 -TestEmail you@example.com

param(
    [string]$KeycloakUrl = $(if ($env:KEYCLOAK_SERVER_URL) { $env:KEYCLOAK_SERVER_URL } else { 'http://localhost:8080' }),
    [string]$Realm = $(if ($env:KEYCLOAK_REALM) { $env:KEYCLOAK_REALM } else { 'scanny' }),
    [string]$AdminUsername = $(if ($env:KEYCLOAK_ADMIN_USERNAME) { $env:KEYCLOAK_ADMIN_USERNAME } else { 'admin' }),
    [string]$AdminPassword = $(if ($env:KEYCLOAK_ADMIN_PASSWORD) { $env:KEYCLOAK_ADMIN_PASSWORD } else { 'admin' }),
    [string]$SmtpHost = $(if ($env:MAIL_HOST) { $env:MAIL_HOST } else { 'localhost' }),
    [int]$SmtpPort = $(if ($env:MAIL_PORT) { [int]$env:MAIL_PORT } else { 1025 }),
    [string]$SmtpFrom = $(if ($env:MAIL_FROM) { $env:MAIL_FROM } else { 'noreply@koddly.app' }),
    [string]$SmtpFromDisplayName = $(if ($env:MAIL_FROM_DISPLAY_NAME) { $env:MAIL_FROM_DISPLAY_NAME } else { 'Koddly' }),
    [string]$SmtpUsername = $(if ($env:MAIL_USERNAME) { $env:MAIL_USERNAME } else { '' }),
    [string]$SmtpPassword = $(if ($env:MAIL_PASSWORD) { $env:MAIL_PASSWORD } else { '' }),
    [switch]$SmtpSsl,
    [switch]$SmtpStartTls,
    [switch]$SmtpAuth,
    [string]$EmailTheme = 'scanny',
    [string]$TestEmail = ''
)

$ErrorActionPreference = 'Stop'

if ($env:MAIL_SMTP_SSL -eq 'true') { $SmtpSsl = $true }
if ($env:MAIL_SMTP_STARTTLS -eq 'true') { $SmtpStartTls = $true }
if ($env:MAIL_SMTP_AUTH -eq 'true') { $SmtpAuth = $true }

Write-Host ''
Write-Host 'Keycloak email setup' -ForegroundColor Cyan
Write-Host "  URL:    $KeycloakUrl"
Write-Host "  Realm:  $Realm"
Write-Host "  SMTP:   ${SmtpHost}:${SmtpPort}"
Write-Host "  From:   $SmtpFromDisplayName <$SmtpFrom>"
Write-Host "  Theme:  $EmailTheme"
Write-Host ''

Write-Host 'Authenticating...' -ForegroundColor DarkGray
$token = (
    Invoke-RestMethod -Method Post `
        -Uri "$KeycloakUrl/realms/master/protocol/openid-connect/token" `
        -ContentType 'application/x-www-form-urlencoded' `
        -Body @{
            username   = $AdminUsername
            password   = $AdminPassword
            grant_type = 'password'
            client_id  = 'admin-cli'
        }
).access_token
$headers = @{ Authorization = "Bearer $token" }

$work = Join-Path $env:TEMP 'kode-kc-email'
New-Item -ItemType Directory -Force -Path $work | Out-Null
$realmIn = Join-Path $work 'realm-in.json'
$realmOut = Join-Path $work 'realm-out.json'
$patchJs = Join-Path $work 'patch-realm-email.js'

Write-Host "Loading realm '$Realm'..." -ForegroundColor DarkGray
$getCode = & curl.exe -s -o $realmIn -w '%{http_code}' `
    -H "Authorization: Bearer $token" `
    "$KeycloakUrl/admin/realms/$Realm"
if ($getCode -ne '200') {
    throw "Failed to GET realm (HTTP $getCode)"
}

$ssl = $SmtpSsl.IsPresent.ToString().ToLower()
$starttls = $SmtpStartTls.IsPresent.ToString().ToLower()
$auth = $SmtpAuth.IsPresent.ToString().ToLower()

$patchSource = @"
const fs = require('fs');
const realm = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
realm.smtpServer = {
  host: process.env.SMTP_HOST,
  port: String(process.env.SMTP_PORT),
  from: process.env.SMTP_FROM,
  fromDisplayName: process.env.SMTP_FROM_DISPLAY,
  ssl: process.env.SMTP_SSL,
  starttls: process.env.SMTP_STARTTLS,
  auth: process.env.SMTP_AUTH
};
if (process.env.SMTP_AUTH === 'true' && process.env.SMTP_USER) {
  realm.smtpServer.user = process.env.SMTP_USER;
  realm.smtpServer.password = process.env.SMTP_PASS || '';
}
realm.emailTheme = process.env.EMAIL_THEME || 'scanny';
realm.verifyEmail = true;
realm.loginWithEmailAllowed = true;
realm.duplicateEmailsAllowed = false;
realm.resetPasswordAllowed = true;
fs.writeFileSync(process.argv[3], JSON.stringify(realm));
"@
Set-Content -Path $patchJs -Value $patchSource -Encoding UTF8

$env:SMTP_HOST = $SmtpHost
$env:SMTP_PORT = "$SmtpPort"
$env:SMTP_FROM = $SmtpFrom
$env:SMTP_FROM_DISPLAY = $SmtpFromDisplayName
$env:SMTP_SSL = $ssl
$env:SMTP_STARTTLS = $starttls
$env:SMTP_AUTH = $auth
$env:SMTP_USER = $SmtpUsername
$env:SMTP_PASS = $SmtpPassword
$env:EMAIL_THEME = $EmailTheme

Write-Host 'Applying SMTP + email theme...' -ForegroundColor DarkGray
& node $patchJs $realmIn $realmOut
if ($LASTEXITCODE -ne 0) { throw 'Failed to patch realm JSON' }

$putCode = & curl.exe -s -o (Join-Path $work 'put.out') -w '%{http_code}' `
    -X PUT "$KeycloakUrl/admin/realms/$Realm" `
    -H "Authorization: Bearer $token" `
    -H 'Content-Type: application/json' `
    --data-binary "@$realmOut"
if ($putCode -ne '204' -and $putCode -ne '200') {
    $err = Get-Content (Join-Path $work 'put.out') -Raw -ErrorAction SilentlyContinue
    throw "Failed to update realm email settings (HTTP $putCode): $err"
}
Write-Host '  OK realm SMTP + theme' -ForegroundColor Green

try {
    $events = Invoke-RestMethod -Method Get -Uri "$KeycloakUrl/admin/realms/$Realm/events/config" -Headers $headers
    $listeners = @($events.eventsListeners)
    if ($listeners -notcontains 'email') { $listeners += 'email' }
    if ($listeners -notcontains 'jboss-logging') { $listeners += 'jboss-logging' }
    $events.eventsEnabled = $true
    $events.eventsListeners = $listeners
    $events.enabledEventTypes = @(
        'LOGIN_ERROR', 'UPDATE_PASSWORD', 'SEND_RESET_PASSWORD', 'SEND_VERIFY_EMAIL',
        'REMOVE_TOTP', 'UPDATE_TOTP'
    )
    $evTmp = Join-Path $work 'events.json'
    $evJson = $events | ConvertTo-Json -Depth 10 -Compress
    [System.IO.File]::WriteAllText($evTmp, $evJson)
    & curl.exe -s -o NUL -w '%{http_code}' -X PUT "$KeycloakUrl/admin/realms/$Realm/events/config" `
        -H "Authorization: Bearer $token" -H 'Content-Type: application/json' `
        --data-binary "@$evTmp" | Out-Null
    Write-Host '  OK email event listeners' -ForegroundColor Green
} catch {
    Write-Host "  (skipped event listeners: $($_.Exception.Message))" -ForegroundColor DarkYellow
}

if ($TestEmail) {
    Write-Host "Sending test execute-actions email to $TestEmail..." -ForegroundColor DarkGray
    $users = Invoke-RestMethod -Method Get `
        -Uri "$KeycloakUrl/admin/realms/$Realm/users?email=$([uri]::EscapeDataString($TestEmail))&exact=true" `
        -Headers $headers
    if (-not $users -or $users.Count -eq 0) {
        throw "No Keycloak user with email $TestEmail - invite/create them first, or pick an existing account."
    }
    $uid = $users[0].id
    Invoke-RestMethod -Method Put `
        -Uri "$KeycloakUrl/admin/realms/$Realm/users/$uid/execute-actions-email" `
        -Headers $headers `
        -ContentType 'application/json' `
        -Body '["VERIFY_EMAIL","UPDATE_PASSWORD"]'
    Write-Host "  OK test invite email queued for $TestEmail" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Email component ready.' -ForegroundColor Green
Write-Host '  Admin + Staff invites use Keycloak execute-actions email (set password in the mail).'
Write-Host '  Dev SMTP catcher: Kode SMTP Sink on :1025 (started by start-dev / ensure-dev-email).'
Write-Host ''
