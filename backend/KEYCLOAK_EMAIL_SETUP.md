# Keycloak Email Configuration for Scanny

This guide explains how to configure Keycloak's email system to send branded emails for account creation, invitations, and password resets.

## Overview

Scanny uses **Keycloak** for all authentication-related emails:
- ✅ Merchant account verification emails
- ✅ Admin invitation emails
- ✅ Staff invitation emails
- ✅ Password reset emails
- ✅ Security notifications

## Custom Email Theme

A custom Scanny email theme has been created at:
```
backend/keycloak-26.0.7/themes/scanny/email/
```

This theme includes:
- **HTML templates** with Scanny branding (orange gradient, modern design)
- **Plain text templates** for email clients that don't support HTML
- **Custom message properties** for all email scenarios

## Email Templates Included

### 1. Email Verification (`emailVerification.ftl`)
Sent when a merchant registers via `/api/auth/merchant/register`
- Welcome message
- Verify email button
- Link expiration notice

### 2. Account Setup / Invitation (`executeActions.ftl`)
Sent when:
- Admin invites another admin (`AdminUserService.invite()`)
- Manager invites staff (`StaffService.createStaff()`)
- Lists required actions (set password, verify email)

### 3. Password Reset (`passwordReset.ftl`)
Sent when user requests password reset
- Reset password button
- Security notice

### 4. Failed Login Alert (`eventLoginError.ftl`)
Sent when multiple failed login attempts occur
- IP address and timestamp
- Security recommendations

### 5. Password Changed Notification (`eventUpdatePassword.ftl`)
Sent after password is successfully changed
- Confirmation of change
- Contact support if unauthorized

### 6. Identity Provider Link (`identityProviderLink.ftl`)
Sent when linking external authentication providers (Google, Facebook, etc.)

## Configuration Steps

### Step 1: Configure SMTP Settings in Keycloak

Keycloak email configuration is **per-realm**. You need to configure SMTP in the Keycloak Admin Console:

1. **Start Keycloak:**
   ```bash
   cd backend/keycloak-26.0.7
   ./bin/kc.bat start-dev  # Windows
   # OR
   ./bin/kc.sh start-dev   # Linux/Mac
   ```

2. **Login to Admin Console:**
   - URL: http://localhost:8080
   - Login with admin credentials from `application.yml`:
     - Username: `${KEYCLOAK_ADMIN_USERNAME}`
     - Password: `${KEYCLOAK_ADMIN_PASSWORD}`

3. **Navigate to Email Settings:**
   - Select the **scanny** realm (top-left dropdown)
   - Go to: **Realm Settings** → **Email** tab

4. **Configure SMTP Settings:**
   
   **For Development (MailHog/Mailpit):**
   ```
   Host: localhost
   Port: 1025
   From: noreply@scanny.app
   From Display Name: Scanny
   Enable SSL: OFF
   Enable StartTLS: OFF
   Enable Authentication: OFF
   ```

   **For Production (SendGrid):**
   ```
   Host: smtp.sendgrid.net
   Port: 587
   From: noreply@scanny.app
   From Display Name: Scanny
   Enable SSL: OFF
   Enable StartTLS: ON
   Enable Authentication: ON
   Username: apikey
   Password: <your-sendgrid-api-key>
   ```

   **For Production (AWS SES):**
   ```
   Host: email-smtp.us-east-1.amazonaws.com
   Port: 587
   From: noreply@scanny.app
   From Display Name: Scanny
   Enable SSL: OFF
   Enable StartTLS: ON
   Enable Authentication: ON
   Username: <AWS-SMTP-Username>
   Password: <AWS-SMTP-Password>
   ```

   **For Production (Gmail - not recommended for production):**
   ```
   Host: smtp.gmail.com
   Port: 587
   From: your-email@gmail.com
   From Display Name: Scanny
   Enable SSL: OFF
   Enable StartTLS: ON
   Enable Authentication: ON
   Username: your-email@gmail.com
   Password: <app-password>
   ```

5. **Test Email Configuration:**
   - Click **"Test connection"** button
   - You should receive a test email at the admin user's email address
   - If successful, click **Save**

### Step 2: Enable Scanny Email Theme

1. In Keycloak Admin Console, still in **Realm Settings**
2. Go to the **Themes** tab
3. Find **Email Theme** dropdown
4. Select **scanny**
5. Click **Save**

### Step 3: Configure Email Verification Requirements

1. Go to **Realm Settings** → **Login** tab
2. Enable the following:
   - ✅ **Verify email**: Users must verify email before first login
   - ✅ **Login with email**: Allow email as username

### Step 4: Configure Email Event Listeners (Optional)

To receive notifications about failed logins and security events:

1. Go to **Realm Settings** → **Events** tab
2. Click on **Config** sub-tab
3. Under **Event Listeners**, ensure **email** is in the list
4. Configure which events trigger emails under **User Events Config**:
   - ✅ LOGIN_ERROR
   - ✅ UPDATE_PASSWORD
   - ✅ REMOVE_TOTP
   - ✅ UPDATE_TOTP

5. Click **Save**

## Environment Variables

For production deployments, Keycloak email settings can be configured via environment variables or Keycloak's configuration file.

### Option A: Environment Variables (Recommended for Docker/K8s)

Add to your Keycloak container:

```bash
# Email Configuration
KC_SPI_EMAIL_TEMPLATE_PROVIDER=freemarker
KC_SPI_EMAIL_TEMPLATE_FREEMARKER_ENABLED=true

# SMTP Configuration (can't be set via env vars - must use admin console or config)
```

### Option B: Keycloak Configuration File

Edit `backend/keycloak-26.0.7/conf/keycloak.conf`:

```properties
# Email theme
spi-theme-default=scanny
spi-theme-email-theme=scanny
```

**Note:** SMTP credentials cannot be set in `keycloak.conf` for security reasons. They must be configured via:
- Admin Console UI (manual setup)
- Keycloak Admin REST API (automated setup)
- Keycloak Terraform Provider (IaC)

## Development Testing with MailHog

For local development, use **MailHog** to capture emails:

### Install MailHog

**Windows (Chocolatey):**
```bash
choco install mailhog
```

**Mac (Homebrew):**
```bash
brew install mailhog
```

**Linux:**
```bash
# Download from https://github.com/mailhog/MailHog/releases
wget https://github.com/mailhog/MailHog/releases/download/v1.0.1/MailHog_linux_amd64
chmod +x MailHog_linux_amd64
sudo mv MailHog_linux_amd64 /usr/local/bin/mailhog
```

**Docker:**
```bash
docker run -d -p 1025:1025 -p 8025:8025 mailhog/mailhog
```

### Start MailHog
```bash
mailhog
```

### View Emails
Open browser: http://localhost:8025

Configure Keycloak to use:
- Host: `localhost`
- Port: `1025`
- Authentication: `OFF`

## How Emails Are Triggered

### 1. Merchant Registration
**Code:** `MerchantService.registerMerchant()`
```java
UUID keycloakUserId = keycloakAdminService.createUser(
    request.email(),
    request.businessName(),
    "",
    "MERCHANT"
);
```
**Keycloak Method:** `sendVerificationEmail(userId)`
**Template Used:** `emailVerification.ftl`

### 2. Admin User Invitation
**Code:** `AdminUserService.invite()`
```java
UUID keycloakUserId = keycloakAdminService.createOrInviteAdminUser(
    email, 
    displayName
);
```
**Keycloak Method:** `executeActionsEmail(["VERIFY_EMAIL", "UPDATE_PASSWORD"])`
**Template Used:** `executeActions.ftl`

### 3. Staff Invitation
**Code:** `StaffService.createStaff()`
```java
UUID keycloakUserId = keycloakAdminService.createOrInviteStaffUser(
    email, 
    displayName
);
```
**Keycloak Method:** `executeActionsEmail(["VERIFY_EMAIL", "UPDATE_PASSWORD"])`
**Template Used:** `executeActions.ftl`

### 4. Resend Invitation
**Code:** `AdminUserService.resendInvite()` or `StaffService.resendInvite()`
```java
keycloakAdminService.resendPasswordSetupEmail(keycloakUserId);
```
**Keycloak Method:** `executeActionsEmail(["VERIFY_EMAIL", "UPDATE_PASSWORD"])`
**Template Used:** `executeActions.ftl`

## Email Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     Scanny Backend (Spring Boot)                 │
│                                                                  │
│  MerchantService.registerMerchant()                             │
│  AdminUserService.invite()                                       │
│  StaffService.createStaff()                                      │
│         │                                                        │
│         ▼                                                        │
│  KeycloakAdminService.createUser()                              │
│  KeycloakAdminService.createOrInviteAdminUser()                 │
│  KeycloakAdminService.createOrInviteStaffUser()                 │
│         │                                                        │
└─────────┼────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Keycloak Server                              │
│                                                                  │
│  User Creation + Role Assignment                                │
│         │                                                        │
│         ▼                                                        │
│  Email Event Triggered                                          │
│         │                                                        │
│         ▼                                                        │
│  Load Email Theme: "scanny"                                     │
│         │                                                        │
│         ▼                                                        │
│  Render Template (emailVerification.ftl / executeActions.ftl)   │
│         │                                                        │
│         ▼                                                        │
│  Send via SMTP                                                  │
│         │                                                        │
└─────────┼────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                      SMTP Server                                 │
│                                                                  │
│  Development: MailHog (localhost:1025)                          │
│  Production:  SendGrid / AWS SES / Mailgun                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                      User's Email Inbox                          │
└─────────────────────────────────────────────────────────────────┘
```

## Customizing Email Templates

### Template Variables Available

All Keycloak email templates have access to these variables:

```ftl
${user.username}          # User's username (usually email)
${user.email}             # User's email address
${user.firstName}         # User's first name
${user.lastName}          # User's last name
${link}                   # Action link (verify email, reset password, etc.)
${linkExpiration}         # How long the link is valid (e.g., "5 minutes")
${realmName}              # Realm name (e.g., "scanny")
${realmUrl}               # Base URL for the realm
```

**For event-related emails** (`eventLoginError.ftl`, `eventUpdatePassword.ftl`):
```ftl
${event.date}             # Timestamp of the event
${event.ipAddress}        # IP address where event occurred
${event.details}          # Map of additional details
```

### Modifying Templates

1. Edit template files in: `backend/keycloak-26.0.7/themes/scanny/email/html/`
2. Restart Keycloak OR disable template caching for development
3. Test by triggering the relevant flow (register, invite, etc.)

### Template Caching (Development)

To disable caching during development:

1. Edit `backend/keycloak-26.0.7/conf/keycloak.conf`
2. Add:
   ```properties
   spi-theme-cache-themes=false
   spi-theme-cache-templates=false
   ```
3. Restart Keycloak

## Troubleshooting

### Emails Not Sending

1. **Check SMTP configuration:**
   - Verify host, port, credentials in Keycloak Admin Console
   - Use "Test connection" button

2. **Check Keycloak logs:**
   ```bash
   tail -f backend/keycloak-26.0.7/data/log/keycloak.log
   ```

3. **Verify email theme is selected:**
   - Realm Settings → Themes → Email Theme = "scanny"

4. **Check if user email exists:**
   - User must have a valid email address in Keycloak

### Emails Going to Spam

1. **Configure SPF record:**
   ```
   v=spf1 include:sendgrid.net ~all
   ```

2. **Configure DKIM:**
   - Set up with your email provider (SendGrid, SES, etc.)

3. **Configure DMARC:**
   ```
   v=DMARC1; p=none; rua=mailto:dmarc@scanny.app
   ```

4. **Use a verified sender domain:**
   - Don't use `@gmail.com` or `@outlook.com` for production
   - Use a custom domain like `@scanny.app`

### Template Errors

1. **Check FreeMarker syntax:**
   - Look for unclosed tags: `<#if>` requires `</#if>`
   - Variables must exist or use `!` for defaults: `${user.firstName!user.username}`

2. **Check Keycloak logs for rendering errors:**
   ```bash
   grep -i "email" backend/keycloak-26.0.7/data/log/keycloak.log
   ```

### Link Expiration

Default link expiration can be configured in Keycloak:

1. **Realm Settings** → **Tokens** tab
2. Adjust:
   - **Email Verification** (default: 5 minutes)
   - **Execute Actions** (default: 5 minutes)
   - **Reset Password** (default: 5 minutes)

## Production Checklist

- [ ] SMTP provider configured (SendGrid, AWS SES, etc.)
- [ ] SPF, DKIM, DMARC records configured for sender domain
- [ ] Email theme set to "scanny"
- [ ] "Verify email" enabled in Realm Settings → Login
- [ ] Email event listeners configured for security notifications
- [ ] Test emails sent successfully
- [ ] From address uses custom domain (not @gmail.com)
- [ ] Email link expiration times reviewed
- [ ] Template caching enabled (remove dev cache settings)
- [ ] Email logs monitored for delivery failures

## References

- [Keycloak Email Configuration](https://www.keycloak.org/docs/latest/server_admin/#_email)
- [Keycloak Themes](https://www.keycloak.org/docs/latest/server_development/#_themes)
- [FreeMarker Template Language](https://freemarker.apache.org/docs/index.html)
- [SendGrid SMTP Setup](https://docs.sendgrid.com/for-developers/sending-email/integrating-with-the-smtp-api)
- [AWS SES SMTP Setup](https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html)
