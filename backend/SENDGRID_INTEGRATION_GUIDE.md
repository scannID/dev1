# SendGrid Integration Guide for Scanny

Complete guide to integrating SendGrid with Scanny's email system (both Keycloak and Spring Mail).

---

## Overview

SendGrid is a cloud-based email delivery service that provides:
- ✅ High deliverability rates (99%+)
- ✅ Email analytics and tracking
- ✅ Scalable infrastructure (millions of emails/day)
- ✅ Email validation and spam prevention
- ✅ Free tier: 100 emails/day forever

Scanny uses SendGrid as the **SMTP relay** for both:
1. **Keycloak emails** (account management)
2. **Spring Mail emails** (business operations)

---

## How It Works

```
┌─────────────────────────────────────────────────────────────┐
│  Scanny Backend                                              │
│                                                              │
│  Keycloak Server    ──┐                                     │
│  Spring Mail        ──┤ SMTP Connection                     │
└───────────────────────┼─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  SendGrid SMTP Relay (smtp.sendgrid.net:587)                │
│                                                              │
│  • Authenticates via API key                                │
│  • Validates sender domain                                  │
│  • Applies domain reputation                                │
│  • Routes to recipient                                      │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Recipient Email Servers (Gmail, Outlook, etc.)             │
└─────────────────────────────────────────────────────────────┘
```

---

## Step 1: Create SendGrid Account

### Sign Up

1. Go to https://signup.sendgrid.com/
2. Choose **Free Plan** (100 emails/day) or **Essentials** ($19.95/mo for 50K emails)
3. Verify your email address
4. Complete account setup

### Free Plan Limits
- **100 emails/day** forever
- Good for development and low-volume production
- All features included

### Essentials Plan ($19.95/mo)
- **50,000 emails/month** (1,667/day average)
- Recommended for production
- Email validation included

---

## Step 2: Create API Key

1. **Login to SendGrid Dashboard**: https://app.sendgrid.com/
2. Go to **Settings** → **API Keys**
3. Click **Create API Key**
4. Settings:
   - **Name**: `Scanny Production` (or `Scanny Development`)
   - **Permissions**: Choose **Restricted Access**
   - Enable only: **Mail Send** → Full Access
5. Click **Create & View**
6. **COPY THE API KEY** — you won't see it again!
7. Store it securely (password manager, environment variable)

**Example API Key:**
```
SG.xxxxxxxxxxxxxxxxxxx.yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy
```

---

## Step 3: Verify Sender Domain (Required for Production)

SendGrid requires you to verify your sender domain to prevent spam.

### Option A: Single Sender Verification (Quick - Dev/Testing)

1. Go to **Settings** → **Sender Authentication**
2. Click **Verify a Single Sender**
3. Fill in:
   - From Name: `Scanny`
   - From Email: `noreply@scanny.app` (or your email for testing)
   - Reply To: `support@scanny.app`
   - Company: `Scanny`
   - Address: Your address
4. Click **Create**
5. Check your email and click verification link
6. ✅ You can now send from this email address

**Note:** Single sender verification is **not recommended for production** because:
- Lower deliverability
- No domain reputation
- Emails may go to spam

### Option B: Domain Authentication (Recommended - Production)

1. Go to **Settings** → **Sender Authentication**
2. Click **Authenticate Your Domain**
3. Select your DNS provider (e.g., Cloudflare, GoDaddy, Route53)
4. Enter your domain: `scanny.app`
5. Click **Next**
6. SendGrid will show DNS records to add:

**Example DNS Records:**
```dns
# CNAME Records for Domain Authentication
em1234.scanny.app    CNAME    u1234567.wl.sendgrid.net
s1._domainkey.scanny.app    CNAME    s1.domainkey.u1234567.wl.sendgrid.net
s2._domainkey.scanny.app    CNAME    s2.domainkey.u1234567.wl.sendgrid.net

# TXT Record for SPF
scanny.app    TXT    v=spf1 include:sendgrid.net ~all

# MX Record (if using SendGrid for inbound email)
scanny.app    MX    mx.sendgrid.net    10
```

7. **Add these records to your DNS provider**
8. Wait 24-48 hours for DNS propagation
9. Click **Verify** in SendGrid dashboard
10. ✅ Domain authenticated

**Benefits:**
- ✅ Much higher deliverability
- ✅ Build domain reputation
- ✅ Professional sender identity
- ✅ DKIM signing automatic
- ✅ Avoid spam folder

---

## Step 4: Configure Keycloak to Use SendGrid

### Option A: Via Admin Console UI (Manual)

1. **Start Keycloak**:
   ```bash
   cd backend/keycloak-26.0.7
   bin\kc.bat start-dev  # Windows
   # OR
   bin/kc.sh start-dev   # Linux/Mac
   ```

2. **Login to Admin Console**: http://localhost:8080

3. **Navigate to Email Settings**:
   - Select **scanny** realm
   - Go to **Realm Settings** → **Email** tab

4. **Configure SendGrid SMTP**:
   ```
   Host: smtp.sendgrid.net
   Port: 587
   From: noreply@scanny.app
   From Display Name: Scanny
   Reply To: (leave empty)
   Reply To Display Name: (leave empty)
   Envelope From: (leave empty)
   
   Enable SSL: OFF
   Enable StartTLS: ON
   Enable Authentication: ON
   Username: apikey
   Password: <paste your SendGrid API key>
   ```

   **Important Notes:**
   - Username is literally the word `apikey` (not your email)
   - Password is your full SendGrid API key starting with `SG.`
   - Port 587 with StartTLS is recommended
   - Alternative: Port 2525 (also supports StartTLS)
   - Port 465 with SSL also works but less common

5. **Test Connection**:
   - Click **Test connection** button
   - You should receive a test email
   - Check SendGrid dashboard → Activity to see it

6. **Set Email Theme**:
   - Go to **Themes** tab
   - Set **Email Theme** to `scanny`
   - Click **Save**

7. ✅ **Done!** Keycloak will now send all emails via SendGrid

### Option B: Via Automated Script (Recommended)

**Windows:**
```powershell
# Set SendGrid credentials
$env:MAIL_HOST = "smtp.sendgrid.net"
$env:MAIL_PORT = "587"
$env:MAIL_USERNAME = "apikey"
$env:MAIL_PASSWORD = "SG.your-api-key-here"
$env:MAIL_SMTP_AUTH = "true"
$env:MAIL_SMTP_STARTTLS = "true"
$env:MAIL_FROM = "noreply@scanny.app"

# Run configuration script
.\backend\scripts\configure-keycloak-email.ps1
```

**Linux/Mac:**
```bash
# Set SendGrid credentials
export MAIL_HOST="smtp.sendgrid.net"
export MAIL_PORT="587"
export MAIL_USERNAME="apikey"
export MAIL_PASSWORD="SG.your-api-key-here"
export MAIL_SMTP_AUTH="true"
export MAIL_SMTP_STARTTLS="true"
export MAIL_FROM="noreply@scanny.app"

# Run configuration script
bash backend/scripts/configure-keycloak-email.sh
```

---

## Step 5: Configure Spring Mail to Use SendGrid

### Development (application-dev.yml)

Create or update `backend/src/main/resources/application-dev.yml`:

```yaml
spring:
  config:
    activate:
      on-profile: dev
  mail:
    host: smtp.sendgrid.net
    port: 587
    username: apikey
    password: ${SENDGRID_API_KEY:SG.your-dev-api-key}
    properties:
      mail:
        smtp:
          auth: true
          starttls:
            enable: true
            required: true
    default-encoding: UTF-8

scanny:
  mail:
    from: noreply@scanny.app
```

### Production (application-prod.yml)

Update `backend/src/main/resources/application-prod.yml`:

```yaml
spring:
  config:
    activate:
      on-profile: prod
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
            required: true
          connectiontimeout: 5000
          timeout: 5000
          writetimeout: 5000
    default-encoding: UTF-8

scanny:
  mail:
    from: ${MAIL_FROM:noreply@scanny.app}
```

### Environment Variables

**For Docker/Production:**
```bash
# .env file or Kubernetes secrets
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
MAIL_FROM=noreply@scanny.app
MAIL_FROM_DISPLAY_NAME=Scanny
```

**For Local Development:**
```bash
# Windows (PowerShell)
$env:SENDGRID_API_KEY = "SG.your-api-key"

# Linux/Mac (bash)
export SENDGRID_API_KEY="SG.your-api-key"
```

---

## Step 6: Test SendGrid Integration

### Test 1: Keycloak Email (Account Verification)

```bash
curl -X POST http://localhost:4000/api/auth/merchant/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "yourrealemail@gmail.com",
    "phoneNumber": "+256700000000",
    "businessName": "Test Restaurant",
    "businessType": "RESTAURANT",
    "businessDescription": "Testing SendGrid",
    "businessAddress": "Kampala",
    "paymentDestination": "+256700000000"
  }'
```

**Expected:**
1. User created in Keycloak
2. Email sent via SendGrid
3. Email arrives in your inbox (not spam!)
4. Check SendGrid dashboard → Activity to see delivery

### Test 2: Spring Mail Email (Quick Payment QR)

```bash
curl -X POST http://localhost:4000/api/quick-payment/public \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Test Payment",
    "amount": 10000,
    "currency": "UGX",
    "ownerName": "Your Name",
    "ownerEmail": "yourrealemail@gmail.com",
    "ownerPhone": "+256700000000",
    "paymentDestination": "+256700000000"
  }'
```

**Expected:**
1. Quick payment code created
2. Email sent via SendGrid
3. Email arrives in your inbox
4. Contains QR payment details

### Test 3: Admin Invitation Email

```bash
# Get admin token first (login as super admin)
TOKEN="<your-jwt-token>"

curl -X POST http://localhost:4000/api/admin/users/invite \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "yourrealemail@gmail.com",
    "displayName": "Test Admin",
    "permissions": ["VIEW_MERCHANTS"]
  }'
```

**Expected:**
1. Admin user created with invitation
2. Email with password setup link sent
3. Email arrives with branded Scanny template

---

## Step 7: Monitor Email Delivery

### SendGrid Dashboard

**View Email Activity:**
1. Go to https://app.sendgrid.com/
2. Click **Activity** in sidebar
3. See all emails sent, delivered, bounced, opened, clicked

**Key Metrics:**
- **Requests**: Total emails sent
- **Delivered**: Successfully delivered
- **Bounced**: Invalid email addresses
- **Opens**: How many recipients opened (if tracking enabled)
- **Clicks**: Link clicks (if tracking enabled)

**Email Status Types:**
- ✅ **Processed**: SendGrid received it
- ✅ **Delivered**: Reached recipient's server
- ⚠️ **Deferred**: Temporarily delayed (will retry)
- ❌ **Bounced**: Permanent failure (invalid email)
- ❌ **Dropped**: Rejected by SendGrid (spam/unsubscribed)
- 📖 **Opened**: Recipient opened the email
- 🔗 **Clicked**: Recipient clicked a link

### Application Logs

**Spring Boot Logs:**
```bash
# Check for mail sending
grep -i "mail" backend/logs/application.log

# Success
INFO  QuickPaymentService - Sent quick-pay owner email for TRK-ABC123 to user@example.com

# Failure
ERROR QuickPaymentService - Failed to send quick-pay owner email for TRK-ABC123
```

**Keycloak Logs:**
```bash
# Check Keycloak email logs
tail -f backend/keycloak-26.0.7/data/log/keycloak.log | grep -i email

# Success
INFO  [org.keycloak.email] Sent email to user@example.com

# Failure
ERROR [org.keycloak.email] Failed to send email: Authentication failed
```

---

## Troubleshooting

### Issue: "Authentication failed"

**Cause:** Wrong API key or username

**Fix:**
1. Verify username is exactly `apikey` (not your email)
2. Verify password is full API key starting with `SG.`
3. Check API key has "Mail Send" permission
4. Try creating a new API key

### Issue: "550 Unauthenticated senders not allowed"

**Cause:** Sender email not verified in SendGrid

**Fix:**
1. Go to SendGrid → Sender Authentication
2. Verify single sender OR authenticate domain
3. Use verified email in `From:` field

### Issue: Emails going to spam

**Causes:**
- Using single sender verification (not domain authentication)
- No SPF/DKIM/DMARC records
- Poor domain reputation
- Spammy content

**Fix:**
1. ✅ Authenticate your domain (see Step 3)
2. ✅ Add SPF record: `v=spf1 include:sendgrid.net ~all`
3. ✅ Add DMARC record: `v=DMARC1; p=none; rua=mailto:dmarc@scanny.app`
4. ✅ Warm up your domain (send gradually increasing volumes)
5. ✅ Monitor reputation in SendGrid dashboard

### Issue: "Connection timeout"

**Cause:** Firewall blocking port 587

**Fix:**
1. Check firewall allows outbound SMTP (port 587)
2. Try alternative port: 2525 or 465
3. For port 465, enable SSL instead of StartTLS:
   ```yaml
   spring.mail:
     port: 465
     properties.mail.smtp:
       ssl.enable: true
       starttls.enable: false
   ```

### Issue: Emails not sending (no errors)

**Debug Steps:**

1. **Check SendGrid Activity**:
   - Any requests showing up?
   - If yes → check delivery status
   - If no → check configuration

2. **Test SMTP Connection** (manual):
   ```bash
   # Windows (PowerShell)
   Test-NetConnection smtp.sendgrid.net -Port 587
   
   # Linux/Mac
   telnet smtp.sendgrid.net 587
   # Type: EHLO localhost
   # Should see: 250-AUTH PLAIN LOGIN
   ```

3. **Enable Debug Logging**:
   
   **Spring Boot** (`application.yml`):
   ```yaml
   logging:
     level:
       org.springframework.mail: DEBUG
       com.scanny.service: DEBUG
   ```
   
   **Keycloak** (`keycloak.conf`):
   ```properties
   log-level=DEBUG
   ```

4. **Check API Key Permissions**:
   - SendGrid Dashboard → Settings → API Keys
   - Click on your key → Edit
   - Ensure "Mail Send" has **Full Access**

---

## Production Best Practices

### 1. Use Dedicated IP (Optional - High Volume)

**When to use:**
- Sending >100K emails/month
- Need full control over sender reputation

**How:**
1. Purchase dedicated IP from SendGrid ($89.95/mo)
2. Configure in SendGrid dashboard
3. Warm up the IP gradually (critical!)

### 2. Set Up Webhooks (Email Events)

**Track email events in real-time:**

1. **Go to SendGrid** → **Settings** → **Mail Settings** → **Event Webhook**
2. **HTTP POST URL**: `https://scanny.app/api/webhooks/sendgrid`
3. **Select Events**:
   - ✅ Delivered
   - ✅ Opened
   - ✅ Clicked
   - ✅ Bounced
   - ✅ Spam Report
4. **Click** → **Enable and Test**

**Implement webhook handler** in Spring Boot:

```java
@RestController
@RequestMapping("/api/webhooks/sendgrid")
public class SendGridWebhookController {
    
    @PostMapping
    public ResponseEntity<Void> handleWebhook(@RequestBody List<SendGridEvent> events) {
        for (SendGridEvent event : events) {
            logger.info("SendGrid event: {} for {}", event.event(), event.email());
            
            switch (event.event()) {
                case "delivered" -> handleDelivered(event);
                case "bounce" -> handleBounce(event);
                case "dropped" -> handleDropped(event);
                case "spam_report" -> handleSpamReport(event);
            }
        }
        return ResponseEntity.ok().build();
    }
}
```

### 3. Enable Link Tracking & Analytics

**SendGrid Dashboard** → **Settings** → **Tracking**:
- ✅ **Click Tracking**: Track link clicks
- ✅ **Open Tracking**: Track email opens
- ✅ **Subscription Tracking**: Unsubscribe link (for marketing emails)

**Note:** Keycloak emails shouldn't track opens/clicks (security/privacy)

### 4. Email Validation (Paid Feature)

**Validate emails before sending:**

```bash
# Validate single email
curl -X POST https://api.sendgrid.com/v3/validations/email \
  -H "Authorization: Bearer $SENDGRID_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "source": "signup"
  }'
```

**Response:**
```json
{
  "result": {
    "email": "test@example.com",
    "verdict": "Valid",
    "score": 0.99,
    "local": "test",
    "host": "example.com",
    "suggestion": null,
    "checks": {
      "domain": { "has_valid_address_syntax": true },
      "mailbox_verification": { "is_deliverable": true }
    }
  }
}
```

### 5. Rate Limiting

SendGrid has rate limits:
- **Free Plan**: 100 emails/day
- **Essentials**: 50K/month (1,667/day average)
- **Pro**: 1.5M/month (50K/day average)

**Handle rate limits** in Spring:

```java
@Configuration
public class MailConfig {
    @Bean
    public JavaMailSender mailSender(
        @Value("${sendgrid.rate-limit:100}") int rateLimit
    ) {
        // Add rate limiting logic
        return new RateLimitedMailSender(mailSender, rateLimit);
    }
}
```

---

## Cost Calculator

| Volume | Plan | Cost/Month | Cost/Email |
|--------|------|------------|------------|
| 100/day (3K/mo) | **Free** | $0 | $0 |
| 1,667/day (50K/mo) | **Essentials** | $19.95 | $0.0004 |
| 16,667/day (500K/mo) | **Pro 500K** | $89.95 | $0.00018 |
| 50K/day (1.5M/mo) | **Pro 1.5M** | $159 | $0.00011 |

**Overage Charges (Essentials):**
- $1.00 per 1,000 additional emails

---

## Alternative Providers

If SendGrid doesn't fit your needs:

| Provider | Free Tier | Pricing | Best For |
|----------|-----------|---------|----------|
| **AWS SES** | 62K/mo | $0.10/1K | AWS ecosystem |
| **Mailgun** | 5K/mo | $35/50K | Developers |
| **Postmark** | 100 test emails | $15/10K | Transactional |
| **Brevo** | 300/day | $25/20K | EU customers |

---

## Security Checklist

- [ ] API key stored in environment variables (not code)
- [ ] API key has minimal permissions (Mail Send only)
- [ ] Domain authenticated (not just single sender)
- [ ] SPF record added to DNS
- [ ] DKIM configured via SendGrid
- [ ] DMARC policy set up
- [ ] From address uses verified domain
- [ ] API key rotated regularly (every 90 days)
- [ ] Webhook endpoint secured (verify signature)
- [ ] Email logs monitored for suspicious activity

---

## Quick Reference

### SMTP Settings (SendGrid)

```
Host: smtp.sendgrid.net
Port: 587 (recommended) or 2525 or 465
Username: apikey
Password: SG.your-api-key
Auth: ON
StartTLS: ON (for 587/2525)
SSL: ON (for 465 only)
```

### Environment Variables

```bash
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxx
MAIL_FROM=noreply@scanny.app
MAIL_HOST=smtp.sendgrid.net
MAIL_PORT=587
MAIL_USERNAME=apikey
MAIL_PASSWORD=${SENDGRID_API_KEY}
MAIL_SMTP_AUTH=true
MAIL_SMTP_STARTTLS=true
```

### SendGrid Dashboard Links

- **Activity Feed**: https://app.sendgrid.com/email_activity
- **API Keys**: https://app.sendgrid.com/settings/api_keys
- **Sender Auth**: https://app.sendgrid.com/settings/sender_auth
- **Statistics**: https://app.sendgrid.com/statistics
- **Suppressions**: https://app.sendgrid.com/suppressions

---

## Support

**SendGrid Support:**
- Docs: https://docs.sendgrid.com/
- API Reference: https://docs.sendgrid.com/api-reference
- Support Portal: https://support.sendgrid.com/

**Scanny Email Docs:**
- Full Setup: `backend/KEYCLOAK_EMAIL_SETUP.md`
- Quick Start: `backend/EMAIL_QUICKSTART.md`
- Developer Reference: `backend/EMAIL_SYSTEM_REFERENCE.md`

---

## Summary

✅ **SendGrid Integration Complete When:**
1. API key created with Mail Send permission
2. Sender domain verified (or single sender for testing)
3. Keycloak configured via Admin Console or script
4. Spring Mail configured in application.yml
5. Environment variables set (production)
6. Test emails sending successfully
7. Emails landing in inbox (not spam)

🎉 **You're ready to send production emails!**
