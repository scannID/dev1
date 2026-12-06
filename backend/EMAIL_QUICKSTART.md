# Email System Quick Start Guide

Get Kode / Scanny invite email working locally.

## Fast path (recommended)

`kode -All` / `.\start-dev.ps1` already:

1. Starts the **Kode SMTP sink** on `:1025` (invite mail prints in that window)
2. Configures the **scanny** realm SMTP + **scanny** email theme

Re-run email setup alone:

```powershell
.\backend\scripts\ensure-dev-email.ps1
# optional test:
.\backend\scripts\ensure-dev-email.ps1 -TestEmail you@example.com
```

---

## Manual pieces (if you skip start-dev)

### 1. SMTP catcher

Default local catcher (no install):

```powershell
node .dev\launchers\smtp-sink.cjs
```

Optional alternatives: MailHog / MailDev on `:1025` (UI often on `:8025`).

### 2. Keycloak

```bash
cd backend/keycloak-26.0.7
bin\kc.bat start-dev   # Windows
# bin/kc.sh start-dev  # Linux/Mac
```

Admin Console: http://localhost:8080

### 3. Configure Keycloak Email

**Automated (recommended):**

```powershell
.\backend\scripts\configure-keycloak-email.ps1
# or
bash backend/scripts/configure-keycloak-email.sh
```

**Manual:**

1. Open http://localhost:8080 → login `admin` / `admin`
2. Realm **scanny** → **Realm Settings** → **Email**
3. Host `localhost`, Port `1025`, From `noreply@koddly.app`, Display Name `Koddly`
4. Auth / SSL / StartTLS **OFF** → Save
5. **Themes** → Email Theme `scanny` → Save

---

## 4. Start Scanny Backend

```bash
cd backend
mvn spring-boot:run
```

---

## 5. Test It!

### Test 1: Register a Merchant

```bash
curl -X POST http://localhost:4000/api/auth/merchant/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "phoneNumber": "+256700000000",
    "businessName": "Test Restaurant",
    "businessType": "RESTAURANT",
    "businessDescription": "Testing email system",
    "businessAddress": "Kampala",
    "paymentDestination": "+256700000000"
  }'
```

### Test 2: Create Quick Payment QR

```bash
curl -X POST http://localhost:4000/api/quick-payment/public \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Test Payment",
    "amount": 10000,
    "currency": "UGX",
    "ownerName": "John Doe",
    "ownerEmail": "john@example.com",
    "ownerPhone": "+256700000000",
    "paymentDestination": "+256700000000"
  }'
```

### View Emails

Open http://localhost:8025 — you should see both emails!

---

## Troubleshooting

**No emails showing up?**

1. **Check MailHog is running:**
   ```bash
   curl http://localhost:8025
   ```

2. **Check Keycloak email config:**
   - Keycloak Admin → scanny realm → Realm Settings → Email
   - Click "Test connection"

3. **Check Keycloak logs:**
   ```bash
   tail -f backend/keycloak-26.0.7/data/log/keycloak.log | grep -i email
   ```

4. **Check backend logs:**
   ```bash
   # Look for mail errors in Spring Boot output
   ```

**Still not working?**

Read the full documentation:
- `backend/KEYCLOAK_EMAIL_SETUP.md` - Complete Keycloak email guide
- `backend/EMAIL_SYSTEM_REFERENCE.md` - Quick reference for developers

---

## What's Next?

### For Development:
- Keep using MailHog
- All emails are captured locally
- No real emails sent

### For Production:
1. Sign up for an email provider:
   - **SendGrid** (Recommended)
   - **AWS SES**
   - **Mailgun**
   
2. Configure SMTP in Keycloak:
   ```
   Host: smtp.sendgrid.net
   Port: 587
   Username: apikey
   Password: <your-api-key>
   Auth: ON
   StartTLS: ON
   ```

3. Update Spring Mail in `application-prod.yml`:
   ```yaml
   spring:
     mail:
       host: smtp.sendgrid.net
       port: 587
       username: apikey
       password: ${SENDGRID_API_KEY}
       properties.mail.smtp:
         auth: true
         starttls.enable: true
   ```

4. Set up DNS records (SPF, DKIM, DMARC)

---

## Email Types Configured

✅ **Keycloak Emails:**
- Account verification (merchant registration)
- Admin invitations
- Staff invitations
- Password resets
- Failed login alerts
- Password change notifications

✅ **Spring Mail Emails:**
- Quick payment QR owner notifications

⏸️ **Not Active Yet:**
- Ticket purchase confirmations (service exists but not wired)

❌ **Explicitly Disabled:**
- Receipt emails (email reserved for account flows)

---

## Summary

```
MailHog (port 1025) ← Keycloak (account emails)
                    ← Spring Boot (business emails)

View all: http://localhost:8025
```

That's it! Email system is ready to use. 🎉
