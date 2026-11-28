# Email System Quick Start Guide

Get Scanny's email system working in 5 minutes.

## 1. Install MailHog (Development Email Testing)

**Windows:**
```powershell
choco install mailhog
```

**Mac:**
```bash
brew install mailhog
```

**Docker (All Platforms):**
```bash
docker run -d -p 1025:1025 -p 8025:8025 --name mailhog mailhog/mailhog
```

**Start MailHog:**
```bash
mailhog
```

**View emails:** http://localhost:8025

---

## 2. Start Keycloak

```bash
cd backend/keycloak-26.0.7

# Windows
bin\kc.bat start-dev

# Linux/Mac
bin/kc.sh start-dev
```

**Admin Console:** http://localhost:8080

---

## 3. Configure Keycloak Email (Choose One Method)

### Method A: Automated Script (Recommended)

**Windows:**
```powershell
.\backend\scripts\configure-keycloak-email.ps1
```

**Linux/Mac:**
```bash
bash backend/scripts/configure-keycloak-email.sh
```

### Method B: Manual Configuration

1. Open http://localhost:8080
2. Login (admin/admin)
3. Select **scanny** realm
4. Go to **Realm Settings** → **Email** tab
5. Configure:
   - Host: `localhost`
   - Port: `1025`
   - From: `noreply@scanny.app`
   - From Display Name: `Scanny`
   - Authentication: `OFF`
   - SSL: `OFF`
   - StartTLS: `OFF`
6. Click **Test connection**
7. Click **Save**
8. Go to **Themes** tab
9. Set **Email Theme** to `scanny`
10. Click **Save**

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
