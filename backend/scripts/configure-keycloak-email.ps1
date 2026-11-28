# PowerShell script to configure Keycloak email settings via Admin REST API
# This automates the email configuration that would normally be done manually in the Admin Console

param(
    [string]$KeycloakUrl = $env:KEYCLOAK_SERVER_URL ?? "http://localhost:8080",
    [string]$Realm = $env:KEYCLOAK_REALM ?? "scanny",
    [string]$AdminUsername = $env:KEYCLOAK_ADMIN_USERNAME ?? "admin",
    [string]$AdminPassword = $env:KEYCLOAK_ADMIN_PASSWORD ?? "admin",
    [string]$SmtpHost = $env:MAIL_HOST ?? "localhost",
    [int]$SmtpPort = $env:MAIL_PORT ?? 1025,
    [string]$SmtpFrom = $env:MAIL_FROM ?? "noreply@scanny.app",
    [string]$SmtpFromDisplayName = $env:MAIL_FROM_DISPLAY_NAME ?? "Scanny",
    [string]$SmtpUsername = $env:MAIL_USERNAME ?? "",
    [string]$SmtpPassword = $env:MAIL_PASSWORD ?? "",
    [bool]$SmtpSsl = ($env:MAIL_SMTP_SSL ?? "false") -eq "true",
    [bool]$SmtpStartTls = ($env:MAIL_SMTP_STARTTLS ?? "false") -eq "true",
    [bool]$SmtpAuth = ($env:MAIL_SMTP_AUTH ?? "false") -eq "true"
)

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "Keycloak Email Configuration Script" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "Keycloak URL: $KeycloakUrl"
Write-Host "Realm: $Realm"
Write-Host "SMTP Host: $SmtpHost`:$SmtpPort"
Write-Host "From: $SmtpFromDisplayName <$SmtpFrom>"
Write-Host "================================================" -ForegroundColor Cyan

# Get admin access token
Write-Host "🔐 Authenticating with Keycloak..." -ForegroundColor Yellow

$tokenParams = @{
    Uri = "$KeycloakUrl/realms/master/protocol/openid-connect/token"
    Method = "POST"
    ContentType = "application/x-www-form-urlencoded"
    Body = @{
        username = $AdminUsername
        password = $AdminPassword
        grant_type = "password"
        client_id = "admin-cli"
    }
}

try {
    $tokenResponse = Invoke-RestMethod @tokenParams
    $accessToken = $tokenResponse.access_token
    Write-Host "✅ Authentication successful" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to authenticate with Keycloak" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

# Configure email settings
Write-Host "📧 Configuring email settings..." -ForegroundColor Yellow

$smtpConfig = @{
    host = $SmtpHost
    port = $SmtpPort.ToString()
    from = $SmtpFrom
    fromDisplayName = $SmtpFromDisplayName
    ssl = $SmtpSsl.ToString().ToLower()
    starttls = $SmtpStartTls.ToString().ToLower()
    auth = $SmtpAuth.ToString().ToLower()
}

if ($SmtpAuth -and $SmtpUsername) {
    $smtpConfig["user"] = $SmtpUsername
    $smtpConfig["password"] = $SmtpPassword
}

$realmUpdate = @{
    smtpServer = $smtpConfig
    emailTheme = "scanny"
    verifyEmail = $true
    loginWithEmailAllowed = $true
    duplicateEmailsAllowed = $false
}

$updateParams = @{
    Uri = "$KeycloakUrl/admin/realms/$Realm"
    Method = "PUT"
    Headers = @{ Authorization = "Bearer $accessToken" }
    ContentType = "application/json"
    Body = ($realmUpdate | ConvertTo-Json -Depth 10)
}

try {
    Invoke-RestMethod @updateParams
    Write-Host "✅ Email configuration updated successfully" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to update email configuration" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

# Enable email event listeners
Write-Host "📨 Configuring email event listeners..." -ForegroundColor Yellow

$eventConfig = @{
    eventsEnabled = $true
    eventsExpiration = 2592000
    eventsListeners = @("jboss-logging", "email")
    enabledEventTypes = @(
        "LOGIN_ERROR",
        "UPDATE_PASSWORD",
        "REMOVE_TOTP",
        "UPDATE_TOTP",
        "SEND_RESET_PASSWORD",
        "SEND_VERIFY_EMAIL"
    )
    adminEventsEnabled = $true
    adminEventsDetailsEnabled = $true
}

$eventParams = @{
    Uri = "$KeycloakUrl/admin/realms/$Realm/events/config"
    Method = "PUT"
    Headers = @{ Authorization = "Bearer $accessToken" }
    ContentType = "application/json"
    Body = ($eventConfig | ConvertTo-Json -Depth 10)
}

try {
    Invoke-RestMethod @eventParams
    Write-Host "✅ Event listeners configured" -ForegroundColor Green
} catch {
    Write-Host "⚠️  Warning: Could not configure event listeners" -ForegroundColor Yellow
}

# Test email (optional)
Write-Host ""
$testEmail = Read-Host "🧪 Would you like to send a test email? Enter email address (or press Enter to skip)"

if ($testEmail) {
    Write-Host "📤 Sending test email to $testEmail..." -ForegroundColor Yellow
    
    $testUser = @{
        username = "test-$([DateTimeOffset]::Now.ToUnixTimeSeconds())"
        email = $testEmail
        enabled = $true
        emailVerified = $false
    }
    
    $createUserParams = @{
        Uri = "$KeycloakUrl/admin/realms/$Realm/users"
        Method = "POST"
        Headers = @{ Authorization = "Bearer $accessToken" }
        ContentType = "application/json"
        Body = ($testUser | ConvertTo-Json)
    }
    
    try {
        $response = Invoke-WebRequest @createUserParams
        $location = $response.Headers.Location
        $testUserId = $location.Substring($location.LastIndexOf('/') + 1)
        
        # Send verification email
        $sendEmailParams = @{
            Uri = "$KeycloakUrl/admin/realms/$Realm/users/$testUserId/send-verify-email"
            Method = "PUT"
            Headers = @{ Authorization = "Bearer $accessToken" }
        }
        
        Invoke-RestMethod @sendEmailParams
        Write-Host "✅ Test email sent! Check $testEmail" -ForegroundColor Green
        
        # Clean up test user
        $deleteParams = @{
            Uri = "$KeycloakUrl/admin/realms/$Realm/users/$testUserId"
            Method = "DELETE"
            Headers = @{ Authorization = "Bearer $accessToken" }
        }
        Invoke-RestMethod @deleteParams
        
    } catch {
        Write-Host "❌ Failed to send test email" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "✨ Keycloak email configuration complete!" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:"
Write-Host "1. Restart Keycloak to apply theme changes"
Write-Host "2. Test by registering a new merchant"
Write-Host "3. Check MailHog at http://localhost:8025 (dev)"
Write-Host "4. Review logs: backend/keycloak-26.0.7/data/log/keycloak.log"
Write-Host ""
