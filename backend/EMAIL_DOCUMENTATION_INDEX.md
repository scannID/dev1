# Scanny Email System - Complete Documentation

Welcome to the Scanny email system documentation. This index helps you find the right guide for your needs.

---

## 🚀 Getting Started

**New to the email system?** Start here:

1. **[Email Quick Start Guide](EMAIL_QUICKSTART.md)** ⚡
   - 5-minute setup for local development
   - Install MailHog and test emails immediately
   - **Start here if you're a developer**

2. **[Email System Reference](EMAIL_SYSTEM_REFERENCE.md)** 📖
   - Quick reference for developers
   - Code examples and testing instructions
   - Common troubleshooting

---

## 📚 Detailed Guides

### For Developers

**[Keycloak Email Setup Guide](KEYCLOAK_EMAIL_SETUP.md)** 🔧
- Complete Keycloak email configuration
- Custom email theme documentation
- Template customization guide
- **Read this for understanding how everything works**

**[Email System Reference](EMAIL_SYSTEM_REFERENCE.md)** 💻
- Developer quick reference
- API endpoints that trigger emails
- Code examples (Java/Spring)
- Testing procedures
- **Your day-to-day reference**

### For Production Deployment

**[SendGrid Integration Guide](SENDGRID_INTEGRATION_GUIDE.md)** 📧
- Complete SendGrid setup (from account creation to production)
- DNS configuration (SPF, DKIM, DMARC)
- Troubleshooting common issues
- Monitoring and analytics
- Alternative providers comparison
- **Essential for production deployment**

**[Production Deployment Checklist](EMAIL_PRODUCTION_CHECKLIST.md)** ✅
- Step-by-step production readiness checklist
- Security and compliance requirements
- Monitoring setup
- Go-live procedures
- **Use this before deploying to production**

---

## 🎯 Find What You Need

### I want to...

#### Set up email for local development
→ **[Email Quick Start Guide](EMAIL_QUICKSTART.md)**
- Install MailHog
- Configure Keycloak
- Test emails locally

#### Understand how the email system works
→ **[Keycloak Email Setup Guide](KEYCLOAK_EMAIL_SETUP.md)**
- Architecture overview
- Keycloak vs Spring Mail
- When emails are sent
- Flow diagrams

#### Deploy to production with SendGrid
→ **[SendGrid Integration Guide](SENDGRID_INTEGRATION_GUIDE.md)**
- Create SendGrid account
- Configure SMTP
- Set up DNS records
- Monitor delivery

#### Make sure I haven't missed anything before launch
→ **[Production Deployment Checklist](EMAIL_PRODUCTION_CHECKLIST.md)**
- Pre-deployment checks
- Security audit
- Testing matrix
- Post-deployment monitoring

#### Add code that sends emails
→ **[Email System Reference](EMAIL_SYSTEM_REFERENCE.md)**
- Code examples
- When to use Keycloak vs Spring Mail
- Testing your code

#### Customize email templates
→ **[Keycloak Email Setup Guide](KEYCLOAK_EMAIL_SETUP.md)** (Template Customization section)
- FreeMarker template syntax
- Available variables
- HTML email best practices

#### Troubleshoot email issues
→ All guides have troubleshooting sections:
- **[Email System Reference](EMAIL_SYSTEM_REFERENCE.md)** - Quick fixes
- **[SendGrid Integration Guide](SENDGRID_INTEGRATION_GUIDE.md)** - SendGrid-specific issues
- **[Keycloak Email Setup Guide](KEYCLOAK_EMAIL_SETUP.md)** - Keycloak configuration issues

---

## 📂 File Structure

```
backend/
├── EMAIL_DOCUMENTATION_INDEX.md         ← You are here
├── EMAIL_QUICKSTART.md                  ← Start here
├── EMAIL_SYSTEM_REFERENCE.md            ← Developer reference
├── KEYCLOAK_EMAIL_SETUP.md              ← Complete Keycloak guide
├── SENDGRID_INTEGRATION_GUIDE.md        ← SendGrid production setup
├── EMAIL_PRODUCTION_CHECKLIST.md        ← Pre-launch checklist
│
├── keycloak-26.0.7/
│   └── themes/
│       └── scanny/
│           └── email/                   ← Email templates
│               ├── html/
│               │   ├── template.ftl     ← Base template
│               │   ├── emailVerification.ftl
│               │   ├── executeActions.ftl
│               │   ├── passwordReset.ftl
│               │   ├── eventLoginError.ftl
│               │   ├── eventUpdatePassword.ftl
│               │   └── identityProviderLink.ftl
│               ├── text/                ← Plain text versions
│               ├── messages/
│               │   └── messages_en.properties
│               └── theme.properties
│
├── scripts/
│   ├── configure-keycloak-email.ps1    ← Windows automation
│   └── configure-keycloak-email.sh     ← Linux/Mac automation
│
└── src/main/
    ├── java/com/scanny/service/
    │   ├── KeycloakAdminService.java    ← Keycloak email integration
    │   ├── TicketMailService.java       ← Spring Mail (tickets)
    │   ├── QuickPaymentService.java     ← Spring Mail (QR codes)
    │   └── ReceiptService.java          ← Spring Mail (receipts - disabled)
    │
    └── resources/
        ├── application.yml              ← Spring Mail config
        └── application-prod.yml         ← Production config
```

---

## 🔄 Email Flow Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    USER ACTIONS                              │
│                                                              │
│  • Register merchant                                         │
│  • Admin invites admin                                       │
│  • Manager invites staff                                     │
│  • User requests password reset                              │
│  • Create Quick Payment QR                                   │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                SCANNY BACKEND (Spring Boot)                  │
│                                                              │
│  Keycloak Integration:                                       │
│    • MerchantService.registerMerchant()                     │
│    • AdminUserService.invite()                              │
│    • StaffService.createStaff()                             │
│    • KeycloakAdminService.createUser()                      │
│         ↓                                                    │
│    Creates user + triggers Keycloak email                   │
│                                                              │
│  Spring Mail Integration:                                    │
│    • QuickPaymentService.sendOwnerEmail()                   │
│    • TicketMailService.sendAttendeeTicket() [not wired]     │
│         ↓                                                    │
│    Uses JavaMailSender directly                             │
└───────────────────────┬─────────────────────────────────────┘
                        │
         ┌──────────────┴──────────────┐
         │                             │
         ▼                             ▼
┌─────────────────┐          ┌─────────────────┐
│   KEYCLOAK      │          │   SPRING MAIL   │
│   Email System  │          │   JavaMailSender│
│                 │          │                 │
│  • Loads theme  │          │  • Direct SMTP  │
│  • Renders FTL  │          │  • HTML compose │
│  • Sends SMTP   │          │  • Send email   │
└────────┬────────┘          └────────┬────────┘
         │                             │
         └──────────────┬──────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                    SMTP SERVER                               │
│                                                              │
│  Development: MailHog (localhost:1025)                       │
│  Production:  SendGrid (smtp.sendgrid.net:587)               │
│               AWS SES / Mailgun / Postmark                   │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                   USER'S INBOX                               │
│                                                              │
│  Gmail / Outlook / Yahoo / Apple Mail                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 📧 Email Types & Templates

| Email Type | Trigger | System | Template | Status |
|-----------|---------|--------|----------|--------|
| **Account Verification** | Merchant registers | Keycloak | `emailVerification.ftl` | ✅ Active |
| **Admin Invitation** | Super admin invites | Keycloak | `executeActions.ftl` | ✅ Active |
| **Staff Invitation** | Manager invites | Keycloak | `executeActions.ftl` | ✅ Active |
| **Password Reset** | User forgot password | Keycloak | `passwordReset.ftl` | ✅ Active |
| **Failed Login Alert** | 3+ failed attempts | Keycloak | `eventLoginError.ftl` | ✅ Active |
| **Password Changed** | Password updated | Keycloak | `eventUpdatePassword.ftl` | ✅ Active |
| **Quick Pay QR** | QR code created | Spring Mail | Java code | ✅ Active |
| **Ticket Confirmation** | Ticket purchased | Spring Mail | Java code | ⏸️ Not wired |
| **Receipt Email** | Receipt generated | Spring Mail | Java code | ❌ Disabled |

---

## 🛠️ Configuration Quick Reference

### Development (MailHog)

**Keycloak (via Admin Console):**
```
Host: localhost
Port: 1025
From: noreply@scanny.app
Auth: OFF
SSL: OFF
StartTLS: OFF
```

**Spring Boot (application.yml):**
```yaml
spring.mail:
  host: localhost
  port: 1025
```

### Production (SendGrid)

**Keycloak (via Admin Console):**
```
Host: smtp.sendgrid.net
Port: 587
From: noreply@scanny.app
Username: apikey
Password: SG.your-api-key
Auth: ON
StartTLS: ON
SSL: OFF
```

**Spring Boot (application-prod.yml):**
```yaml
spring.mail:
  host: smtp.sendgrid.net
  port: 587
  username: apikey
  password: ${SENDGRID_API_KEY}
  properties.mail.smtp:
    auth: true
    starttls.enable: true
```

---

## 🧪 Testing

### Quick Tests

**1. Test Keycloak Email (Account Verification):**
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

**2. Test Spring Mail Email (Quick Payment QR):**
```bash
curl -X POST http://localhost:4000/api/quick-payment/public \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Test",
    "amount": 10000,
    "currency": "UGX",
    "ownerName": "John Doe",
    "ownerEmail": "test@example.com",
    "ownerPhone": "+256700000000",
    "paymentDestination": "+256700000000"
  }'
```

**3. View Emails:**
- Development: http://localhost:8025 (MailHog)
- Production: https://app.sendgrid.com/email_activity

---

## 🆘 Support

### Getting Help

1. **Search documentation** using this index
2. **Check troubleshooting sections** in relevant guides
3. **Review Keycloak logs**: `backend/keycloak-26.0.7/data/log/keycloak.log`
4. **Review application logs**: Spring Boot console output
5. **Check SendGrid Activity**: https://app.sendgrid.com/email_activity

### Common Issues & Solutions

| Issue | Quick Fix | Full Guide |
|-------|-----------|------------|
| Emails not sending | Check SMTP config | [Email System Reference](EMAIL_SYSTEM_REFERENCE.md) → Troubleshooting |
| Emails in spam | Configure DNS records | [SendGrid Integration](SENDGRID_INTEGRATION_GUIDE.md) → Domain Authentication |
| Template not updating | Restart Keycloak | [Keycloak Email Setup](KEYCLOAK_EMAIL_SETUP.md) → Template Caching |
| Authentication failed | Check API key | [SendGrid Integration](SENDGRID_INTEGRATION_GUIDE.md) → Troubleshooting |
| Link expired | Increase token lifetime | [Keycloak Email Setup](KEYCLOAK_EMAIL_SETUP.md) → Link Expiration |

---

## 📊 Key Metrics to Monitor

**Daily:**
- Total emails sent
- Delivery rate (target: >95%)
- Bounce rate (target: <5%)
- Spam report rate (target: <0.1%)

**Weekly:**
- Domain reputation score
- Email engagement (opens/clicks - if tracked)
- Failed login alert frequency

**Monthly:**
- Email volume trends
- Cost per email
- Template performance

---

## 🔐 Security Reminders

- ✅ API keys stored in environment variables (never in code)
- ✅ API keys rotated every 90 days
- ✅ Minimal permissions (Mail Send only)
- ✅ HTTPS for all production traffic
- ✅ Email logs sanitized (no passwords/tokens)
- ✅ SendGrid webhooks secured (signature verification)

---

## 📅 Maintenance Schedule

**Monthly:**
- Review SendGrid metrics
- Clean suppression lists
- Update documentation

**Quarterly:**
- Rotate API keys
- Audit security settings
- Review email templates

**Annually:**
- Evaluate email provider
- Update disaster recovery plan
- Review compliance requirements

---

## 🎓 Learning Resources

**Keycloak:**
- Official Docs: https://www.keycloak.org/docs/latest/server_admin/#_email
- Email Themes: https://www.keycloak.org/docs/latest/server_development/#_themes

**SendGrid:**
- Getting Started: https://docs.sendgrid.com/for-developers/sending-email
- SMTP Integration: https://docs.sendgrid.com/for-developers/sending-email/integrating-with-the-smtp-api

**Email Best Practices:**
- Deliverability Guide: https://sendgrid.com/resource/the-deliverability-guide/
- SPF/DKIM/DMARC: https://www.cloudflare.com/learning/dns/dns-records/

**Spring Boot Mail:**
- Spring Mail Reference: https://docs.spring.io/spring-boot/docs/current/reference/html/io.html#io.email

---

## 📝 Document Versions

| Document | Last Updated | Version |
|----------|-------------|---------|
| Email Documentation Index | 2024-11-26 | 1.0 |
| Email Quick Start | 2024-11-26 | 1.0 |
| Email System Reference | 2024-11-26 | 1.0 |
| Keycloak Email Setup | 2024-11-26 | 1.0 |
| SendGrid Integration | 2024-11-26 | 1.0 |
| Production Checklist | 2024-11-26 | 1.0 |

---

## 🎉 You're All Set!

The Scanny email system is fully documented and ready to use. Start with the **[Quick Start Guide](EMAIL_QUICKSTART.md)** and work your way through based on your needs.

Questions or issues? Check the troubleshooting sections in each guide.

**Happy emailing! 📧**
