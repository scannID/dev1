# Scanny Email System Reference

## Quick Overview

The Scanny system uses **two separate email mechanisms**:

### 1. Keycloak Emails (Account Management)
- ✅ Account verification
- ✅ Admin invitations  
- ✅ Staff invitations
- ✅ Password resets
- ✅ Security alerts

**Location**: Configured in Keycloak Admin Console  
**Templates**: `backend/keycloak-26.0.7/themes/scanny/email/`

### 2. Spring Mail (Transactional Emails)
- ⏸️  Ticket confirmations (service exists but not wired up)
- ✅ Quick Payment QR owner notifications  
- ❌ Receipt emails (explicitly disabled)

**Location**: `application.yml` → `spring.mail.*`  
**Services**: `TicketMailService`, `QuickPaymentService`

---

## When Is Email Sent?

### Account Creation & Invitations (Keycloak)

| Action | Trigger | Email Template | Method |
|--------|---------|----------------|--------|
| Merchant registers | `POST /api/auth/merchant/register` | `emailVerification.ftl` | `KeycloakAdminService.sendVerificationEmail()` |
| Admin invites admin | `POST /api/admin/users/invite` | `executeActions.ftl` | `KeycloakAdminService.sendPasswordSetupEmail()` |
| Manager invites staff | `POST /api/businesses/{id}/staff` | `executeActions.ftl` | `KeycloakAdminService.sendPasswordSetupEmail()` |
| Resend admin invite | `POST /api/admin/users/{id}/resend` | `executeActions.ftl` | `KeycloakAdminService.resendPasswordSetupEmail()` |
| Resend staff invite | `POST /api/businesses/{id}/staff/{staffId}/resend` | `executeActions.ftl` | `KeycloakAdminService.resendPasswordSetupEmail()` |
| Password reset requested | Keycloak UI | `passwordReset.ftl` | Keycloak built-in |
| Failed login (3+ attempts) | Automatic | `eventLoginError.ftl` | Keycloak event listener |
| Password changed | Automatic | `eventUpdatePassword.ftl` | Keycloak event listener |

### Business Operations (Spring Mail)

| Action | Trigger | Status | Service |
|--------|---------|--------|---------|
| Quick payment QR created | `POST /api/quick-payment/public` | ✅ Active | `QuickPaymentService.sendOwnerEmail()` |
| Ticket purchased | `POST /api/tickets/purchase` | ⏸️  Not wired up | `TicketMailService.sendAttendeeTicket()` |
| Receipt generated | `POST /api/receipts` | ❌ Disabled | `ReceiptService.sendReceiptEmail()` |

---

## Configuration

### For Keycloak Emails

**Admin Console Setup** (Manual):
1. Start Keycloak: `cd backend/keycloak-26.0.7 && ./bin/kc.bat start-dev`
2. Login: http://localhost:8080
3. Realm: `scanny` → Realm Settings → Email
4. Configure SMTP settings
5. Set Email Theme to `scanny`
6. Test connection

**Automated Setup** (Script):
```powershell
# Windows
.\backend\scripts\configure-keycloak-email.ps1

# Linux/Mac
bash backend/scripts/configure-keycloak-email.sh
```

**Environment Variables** (for SMTP):
```bash
# Applied via Keycloak Admin Console or REST API, not keycloak.conf
MAIL_HOST=localhost
MAIL_PORT=1025
MAIL_FROM=noreply@scanny.app
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_SMTP_AUTH=false
MAIL_SMTP_STARTTLS=false
```

### For Spring Mail Emails

**Configuration File**: `backend/src/main/resources/application.yml`

```yaml
spring:
  mail:
    host: ${MAIL_HOST:localhost}
    port: ${MAIL_PORT:1025}
    username: ${MAIL_USERNAME:}
    password: ${MAIL_PASSWORD:}
    properties:
      mail:
        smtp:
          auth: ${MAIL_SMTP_AUTH:false}
          starttls:
            enable: ${MAIL_SMTP_STARTTLS:false}
```

---

## Development Testing

### Setup MailHog (Recommended)

MailHog captures all emails locally without sending them:

**Install:**
```bash
# Windows
choco install mailhog

# Mac
brew install mailhog

# Linux
wget https://github.com/mailhog/MailHog/releases/download/v1.0.1/MailHog_linux_amd64
chmod +x MailHog_linux_amd64
sudo mv MailHog_linux_amd64 /usr/local/bin/mailhog

# Docker
docker run -d -p 1025:1025 -p 8025:8025 mailhog/mailhog
```

**Start:**
```bash
mailhog
```

**View Emails:** http://localhost:8025

**Configuration for MailHog:**
- Host: `localhost`
- Port: `1025`
- Auth: `false`
- SSL: `false`
- StartTLS: `false`

---

## Testing Email Flows

### 1. Test Merchant Registration Email

```bash
curl -X POST http://localhost:4000/api/auth/merchant/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "phoneNumber": "+256700000000",
    "businessName": "Test Business",
    "businessType": "RESTAURANT",
    "businessDescription": "Testing",
    "businessAddress": "Kampala",
    "paymentDestination": "+256700000000"
  }'
```

**Expected:**
- User created in Keycloak
- Email sent to `test@example.com`
- Template: `emailVerification.ftl`
- Check MailHog at http://localhost:8025

### 2. Test Admin Invitation Email

**Prerequisites:** You must be logged in as a super admin.

```bash
# Get token first
TOKEN="<your-admin-jwt-token>"

curl -X POST http://localhost:4000/api/admin/users/invite \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newadmin@example.com",
    "displayName": "New Admin",
    "permissions": ["VIEW_MERCHANTS", "VIEW_ANALYTICS"]
  }'
```

**Expected:**
- Admin user created in Keycloak with ADMIN role
- Email sent to `newadmin@example.com`
- Template: `executeActions.ftl`
- Required actions: VERIFY_EMAIL, UPDATE_PASSWORD

### 3. Test Staff Invitation Email

```bash
# Get merchant token first
TOKEN="<your-merchant-jwt-token>"
BUSINESS_ID="<your-business-id>"

curl -X POST http://localhost:4000/api/businesses/$BUSINESS_ID/staff \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "staff@example.com",
    "displayName": "John Doe",
    "role": "WAITER"
  }'
```

**Expected:**
- Staff user created in Keycloak with STAFF role
- Email sent to `staff@example.com`
- Template: `executeActions.ftl`

### 4. Test Quick Payment QR Email

```bash
curl -X POST http://localhost:4000/api/quick-payment/public \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Event Ticket Payment",
    "amount": 50000,
    "currency": "UGX",
    "ownerName": "Jane Doe",
    "ownerEmail": "jane@example.com",
    "ownerPhone": "+256700000000",
    "paymentDestination": "+256700000000",
    "paymentDestinationType": "MobileMoney"
  }'
```

**Expected:**
- Quick payment code created
- Email sent to `jane@example.com` via Spring Mail
- Service: `QuickPaymentService.sendOwnerEmail()`

### 5. Test Password Reset Email

**Via Keycloak UI:**
1. Go to http://localhost:8080/realms/scanny/account
2. Click "Forgot password"
3. Enter email
4. Check MailHog

**Expected:**
- Template: `passwordReset.ftl`
- Link expires in 5 minutes (default)

---

## Code Examples

### Triggering Keycloak Emails Programmatically

```java
@Service
public class MyService {
    private final KeycloakAdminService keycloakAdminService;
    
    // Create user and send verification email
    public void registerUser(String email, String name) {
        UUID userId = keycloakAdminService.createUser(
            email, 
            name, 
            "", 
            "MERCHANT"
        );
        // Email is sent automatically by KeycloakAdminService.sendVerificationEmail()
    }
    
    // Invite admin or staff
    public void inviteUser(String email, String displayName) {
        UUID userId = keycloakAdminService.createOrInviteAdminUser(
            email, 
            displayName
        );
        // Email is sent automatically by KeycloakAdminService.sendPasswordSetupEmail()
    }
    
    // Resend invitation
    public void resendInvite(UUID keycloakUserId) {
        keycloakAdminService.resendPasswordSetupEmail(keycloakUserId);
    }
}
```

### Sending Spring Mail Emails

```java
@Service
public class MyEmailService {
    private final JavaMailSender mailSender;
    
    public MyEmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSender = mailSenderProvider.getIfAvailable();
    }
    
    public void sendCustomEmail(String to, String subject, String body) {
        if (mailSender == null) {
            logger.warn("Mail sender not configured; skipping email");
            return;
        }
        
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom("noreply@scanny.app");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(body, true); // true = HTML
            
            mailSender.send(message);
            logger.info("Email sent to {}", to);
        } catch (MessagingException | MailException e) {
            logger.error("Failed to send email", e);
        }
    }
}
```

---

## Production Deployment

### Recommended SMTP Providers

| Provider | Use Case | Setup Difficulty |
|----------|----------|------------------|
| **SendGrid** | General purpose, great deliverability | Easy |
| **AWS SES** | AWS ecosystem, cost-effective | Medium |
| **Mailgun** | Transactional emails, good API | Easy |
| **Postmark** | Transactional-focused, premium | Easy |

### SendGrid Setup Example

**Keycloak Configuration:**
```
Host: smtp.sendgrid.net
Port: 587
From: noreply@scanny.app
Auth: ON
Username: apikey
Password: <your-sendgrid-api-key>
StartTLS: ON
SSL: OFF
```

**Spring Mail Configuration:**
```yaml
spring:
  mail:
    host: smtp.sendgrid.net
    port: 587
    username: apikey
    password: ${SENDGRID_API_KEY}
    properties:
      mail:
        smtp:
          auth: true
          starttls:
            enable: true
```

### DNS Records (Required)

```
# SPF
TXT @ v=spf1 include:sendgrid.net ~all

# DKIM (provided by SendGrid)
CNAME s1._domainkey em1234.scanny.app

# DMARC
TXT _dmarc v=DMARC1; p=none; rua=mailto:dmarc@scanny.app
```

---

## Troubleshooting

### Common Issues

**Issue:** Emails not sending from Keycloak
- ✅ Check SMTP config in Realm Settings → Email
- ✅ Click "Test connection" button
- ✅ Verify email theme is "scanny"
- ✅ Check Keycloak logs: `backend/keycloak-26.0.7/data/log/keycloak.log`

**Issue:** Emails going to spam
- ✅ Set up SPF, DKIM, DMARC records
- ✅ Use a verified sender domain
- ✅ Don't use @gmail.com in production

**Issue:** Email templates not updating
- ✅ Restart Keycloak after template changes
- ✅ Disable template caching in `keycloak.conf`
- ✅ Clear browser cache

**Issue:** Spring Mail emails not sending
- ✅ Check `application.yml` SMTP config
- ✅ Verify `JavaMailSender` bean is created
- ✅ Check application logs for mail exceptions
- ✅ Ensure MAIL_HOST environment variable is set

**Issue:** Link expired immediately
- ✅ Check Realm Settings → Tokens
- ✅ Increase "Email Verification" expiration
- ✅ Increase "Execute Actions" expiration

---

## Support & Documentation

- **Keycloak Email Docs**: https://www.keycloak.org/docs/latest/server_admin/#_email
- **Spring Mail Docs**: https://docs.spring.io/spring-boot/docs/current/reference/html/io.html#io.email
- **FreeMarker (Template Language)**: https://freemarker.apache.org/docs/
- **MailHog**: https://github.com/mailhog/MailHog

---

## Summary

| Email Type | System | Configuration | Templates |
|------------|--------|---------------|-----------|
| Account creation | Keycloak | Realm Settings | `email/html/*.ftl` |
| Invitations | Keycloak | Realm Settings | `email/html/*.ftl` |
| Password resets | Keycloak | Realm Settings | `email/html/*.ftl` |
| Security alerts | Keycloak | Event Config | `email/html/*.ftl` |
| Quick Pay QR | Spring Mail | application.yml | Java code |
| Tickets | Spring Mail | application.yml | Java code (not active) |
| Receipts | Spring Mail | ❌ Disabled | Java code |

**For account management emails** → Configure Keycloak  
**For business operations emails** → Configure Spring Mail
