# Email System - Production Deployment Checklist

Use this checklist to ensure your email system is production-ready.

---

## Pre-Deployment

### 1. Email Provider Setup

- [ ] **SendGrid account created** (or alternative: AWS SES, Mailgun)
- [ ] **API key created** with Mail Send permissions
- [ ] **API key stored securely** in environment variables or secrets manager
- [ ] **Free tier limits understood** (100/day) or paid plan purchased
- [ ] **Billing alerts configured** in SendGrid dashboard

### 2. Domain Configuration

- [ ] **Domain purchased** (e.g., scanny.app)
- [ ] **DNS access confirmed** (can add records)
- [ ] **Domain authenticated in SendGrid**
  - [ ] CNAME records added for DKIM
  - [ ] Records verified (green checkmark in SendGrid)
- [ ] **SPF record added**: `v=spf1 include:sendgrid.net ~all`
- [ ] **DMARC record added**: `v=DMARC1; p=none; rua=mailto:dmarc@scanny.app`
- [ ] **DNS propagation verified** (use https://mxtoolbox.com/)

### 3. Sender Identity

- [ ] **From address decided**: `noreply@scanny.app` or `hello@scanny.app`
- [ ] **Reply-to address configured** (optional): `support@scanny.app`
- [ ] **Display name set**: "Scanny"
- [ ] **Sender address matches verified domain**
- [ ] **Test email sent to multiple providers** (Gmail, Outlook, Yahoo)
- [ ] **Spam score checked** (use https://www.mail-tester.com/)

---

## Keycloak Configuration

### 4. SMTP Settings

- [ ] **Keycloak started** and accessible
- [ ] **Realm selected**: `scanny`
- [ ] **Email settings configured**:
  - [ ] Host: `smtp.sendgrid.net`
  - [ ] Port: `587`
  - [ ] From: `noreply@scanny.app`
  - [ ] From Display Name: `Scanny`
  - [ ] Authentication: ON
  - [ ] Username: `apikey`
  - [ ] Password: SendGrid API key
  - [ ] StartTLS: ON
  - [ ] SSL: OFF
- [ ] **Connection tested** successfully
- [ ] **Configuration saved**

### 5. Email Theme

- [ ] **Custom theme deployed**: `themes/scanny/email/`
- [ ] **Email theme set to `scanny`** in Realm Settings → Themes
- [ ] **Template caching enabled** (remove dev cache settings)
- [ ] **Theme verified** by sending test email
- [ ] **HTML rendering checked** in multiple email clients

### 6. Email Events

- [ ] **Email event listeners enabled**:
  - [ ] `jboss-logging`
  - [ ] `email`
- [ ] **Event types configured**:
  - [ ] LOGIN_ERROR
  - [ ] UPDATE_PASSWORD
  - [ ] REMOVE_TOTP
  - [ ] UPDATE_TOTP
- [ ] **Email verification required** in Login settings
- [ ] **Login with email allowed**
- [ ] **Duplicate emails blocked**

---

## Spring Boot Configuration

### 7. Application Configuration

- [ ] **Production profile created**: `application-prod.yml`
- [ ] **SMTP settings in prod config**:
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
            starttls.enable: true
  ```
- [ ] **Mail sender from address**: `noreply@scanny.app`
- [ ] **Environment variables documented**
- [ ] **Connection timeouts configured**

### 8. Environment Variables

- [ ] **SENDGRID_API_KEY set** in production environment
- [ ] **MAIL_FROM set**: `noreply@scanny.app`
- [ ] **Other mail vars configured** (if needed)
- [ ] **Secrets stored securely** (AWS Secrets Manager, Azure Key Vault, etc.)
- [ ] **Secrets NOT in source control**
- [ ] **Example .env.example file created** (without actual values)

---

## Testing

### 9. Functional Testing

- [ ] **Merchant registration email tested**
  - [ ] Email received
  - [ ] Link works
  - [ ] Branding correct
  - [ ] No typos
- [ ] **Admin invitation email tested**
  - [ ] Email received
  - [ ] Password setup link works
  - [ ] Actions complete successfully
- [ ] **Staff invitation email tested**
  - [ ] Email received
  - [ ] Multi-business access works
- [ ] **Password reset email tested**
  - [ ] Link works
  - [ ] Expires after use
  - [ ] Expires after timeout
- [ ] **Quick payment QR email tested**
  - [ ] Email received
  - [ ] Links work
  - [ ] Tracking number visible
- [ ] **Failed login alert tested** (3+ failed attempts)
- [ ] **Password change notification tested**

### 10. Cross-Client Testing

Test emails in multiple email clients:

- [ ] **Gmail (web)**
- [ ] **Gmail (Android/iOS)**
- [ ] **Outlook (web)**
- [ ] **Outlook (desktop)**
- [ ] **Apple Mail (iOS)**
- [ ] **Apple Mail (macOS)**
- [ ] **Yahoo Mail**
- [ ] **ProtonMail** (if targeting privacy-conscious users)

### 11. Deliverability Testing

- [ ] **Emails landing in inbox** (not spam/promotions)
- [ ] **Spam score checked** (https://www.mail-tester.com/)
  - [ ] Score > 8/10
- [ ] **SPF check passing**
- [ ] **DKIM check passing**
- [ ] **DMARC check passing**
- [ ] **Domain reputation checked** (https://senderscore.org/)
- [ ] **Blacklist status verified** (https://mxtoolbox.com/blacklists.aspx)

### 12. Performance Testing

- [ ] **Email sending under load tested**
  - [ ] 10 emails/minute
  - [ ] 100 emails/hour
  - [ ] Rate limits respected
- [ ] **Timeout scenarios tested**
  - [ ] SMTP connection timeout
  - [ ] Mail server unavailable
  - [ ] Graceful degradation verified
- [ ] **Retry logic tested** (if implemented)
- [ ] **Queue handling tested** (if implemented)

---

## Monitoring & Alerting

### 13. Logging

- [ ] **Email sending logged** in application logs
  - [ ] Success events logged
  - [ ] Failure events logged with reason
  - [ ] Recipient email logged (or hashed for privacy)
- [ ] **Keycloak email events logged**
- [ ] **Log retention policy set** (30-90 days)
- [ ] **Sensitive data NOT logged** (API keys, passwords)
- [ ] **Logs centralized** (ELK, CloudWatch, Datadog, etc.)

### 14. SendGrid Monitoring

- [ ] **SendGrid Activity dashboard bookmarked**
- [ ] **Daily email stats reviewed**:
  - [ ] Requests
  - [ ] Delivered
  - [ ] Bounces
  - [ ] Spam reports
- [ ] **Webhook endpoint configured** (optional but recommended)
  - [ ] Delivered events tracked
  - [ ] Bounce events tracked
  - [ ] Spam report events tracked
- [ ] **Alert thresholds set**:
  - [ ] Bounce rate > 5%
  - [ ] Spam report rate > 0.1%
  - [ ] Delivery rate < 95%

### 15. Application Monitoring

- [ ] **Email metrics tracked**:
  - [ ] Total emails sent
  - [ ] Success rate
  - [ ] Failure rate
  - [ ] Average send time
- [ ] **Alerts configured**:
  - [ ] Email sending failures spike
  - [ ] SMTP authentication failures
  - [ ] Email queue backlog (if using queue)
- [ ] **Health check includes email** (optional):
  ```java
  @HealthIndicator
  public Health emailHealth() {
      if (canConnectToSmtp()) {
          return Health.up().build();
      }
      return Health.down().build();
  }
  ```

---

## Security

### 16. Access Control

- [ ] **API keys access restricted** to authorized personnel only
- [ ] **API keys stored in secrets manager** (not in code/config)
- [ ] **Principle of least privilege applied** (Mail Send only)
- [ ] **API key rotation policy defined** (every 90 days)
- [ ] **Webhook endpoint secured** (if configured):
  - [ ] Signature verification enabled
  - [ ] HTTPS only
  - [ ] Rate limiting applied

### 17. Privacy & Compliance

- [ ] **GDPR compliance reviewed** (if applicable)
  - [ ] User consent for marketing emails (N/A for transactional)
  - [ ] Unsubscribe link in marketing emails
  - [ ] Data retention policy documented
- [ ] **CAN-SPAM compliance** (US):
  - [ ] Physical address in emails (for marketing)
  - [ ] Unsubscribe mechanism (for marketing)
  - [ ] Accurate From/Subject lines
- [ ] **User data handling documented**:
  - [ ] Email addresses encrypted at rest
  - [ ] Logs sanitized of PII
  - [ ] Data deletion process defined

### 18. Rate Limiting & Abuse Prevention

- [ ] **Rate limits implemented** to prevent abuse:
  - [ ] Max X invitations per admin per day
  - [ ] Max Y registration emails per IP per hour
  - [ ] Email validation before sending
- [ ] **Spam prevention**:
  - [ ] Email address validation (regex + DNS check)
  - [ ] Captcha on registration (if spam issues)
  - [ ] Suspicious pattern detection

---

## Documentation

### 19. Internal Documentation

- [ ] **Email system architecture documented**
- [ ] **Configuration steps documented**
- [ ] **Troubleshooting guide created**
- [ ] **Runbooks created for common issues**:
  - [ ] Email delivery failures
  - [ ] High bounce rates
  - [ ] API key rotation
- [ ] **Team trained on email system**
- [ ] **On-call procedures documented**

### 20. User-Facing

- [ ] **Email expectations communicated to users**:
  - [ ] Check spam folder instructions
  - [ ] Whitelist sender address suggestion
  - [ ] Support contact if email not received
- [ ] **FAQ updated** with email-related questions
- [ ] **Help articles created**:
  - [ ] "Didn't receive verification email?"
  - [ ] "How to resend invitation?"
  - [ ] "Email link expired"

---

## Backup & Disaster Recovery

### 21. Failover Planning

- [ ] **Backup SMTP provider configured** (optional):
  - [ ] AWS SES as fallback
  - [ ] Automatic failover logic
- [ ] **Email queue implemented** (optional but recommended):
  - [ ] Failed emails queued for retry
  - [ ] Dead letter queue for permanent failures
  - [ ] Queue monitoring
- [ ] **Manual override documented**:
  - [ ] How to send individual emails manually
  - [ ] How to bulk resend failed emails

### 22. Configuration Backup

- [ ] **Keycloak realm exported** with email settings
- [ ] **Spring config backed up** in version control
- [ ] **DNS records documented**
- [ ] **SendGrid configuration documented**
- [ ] **Recovery procedures documented**

---

## Go-Live

### 23. Deployment

- [ ] **Email system tested end-to-end** in staging
- [ ] **Production deployment plan created**
- [ ] **Rollback plan documented**
- [ ] **Deployment window scheduled** (low-traffic time)
- [ ] **Team notified** of deployment
- [ ] **Support team briefed** on new email flows

### 24. Post-Deployment

- [ ] **Smoke tests run** immediately after deployment:
  - [ ] Test registration
  - [ ] Test invitation
  - [ ] Test password reset
- [ ] **Monitoring dashboards watched** for first 24 hours:
  - [ ] Email delivery rate
  - [ ] Error rates
  - [ ] User reports
- [ ] **User feedback collected**
- [ ] **Issues logged and prioritized**
- [ ] **Post-deployment review scheduled**

---

## Ongoing Maintenance

### 25. Regular Tasks

**Daily:**
- [ ] Review SendGrid Activity dashboard
- [ ] Check bounce/spam rates

**Weekly:**
- [ ] Review email metrics
- [ ] Check for new bounces/unsubscribes
- [ ] Monitor domain reputation

**Monthly:**
- [ ] Review and clean suppression lists
- [ ] Analyze email performance trends
- [ ] Update documentation if needed

**Quarterly:**
- [ ] Rotate API keys
- [ ] Review and update email templates
- [ ] Audit email security settings
- [ ] Review compliance with regulations

**Annually:**
- [ ] Review email provider contract
- [ ] Evaluate alternative providers
- [ ] Update disaster recovery procedures

---

## Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Developer | __________ | ______ | __________ |
| DevOps | __________ | ______ | __________ |
| QA | __________ | ______ | __________ |
| Product Manager | __________ | ______ | __________ |

---

## Notes & Issues

Document any deviations from this checklist or known issues:

```
_____________________________________________________________________________

_____________________________________________________________________________

_____________________________________________________________________________
```

---

## Quick Status Check

**Before Production Deployment:**

```bash
# 1. Check DNS records
nslookup -type=TXT scanny.app
nslookup -type=TXT _dmarc.scanny.app

# 2. Test SMTP connection
telnet smtp.sendgrid.net 587

# 3. Verify Keycloak email config
curl http://keycloak-server:8080/admin/realms/scanny

# 4. Check environment variables
echo $SENDGRID_API_KEY | head -c 10

# 5. Send test email
curl -X POST http://localhost:4000/api/quick-payment/public \
  -H "Content-Type: application/json" \
  -d '{"description":"Test","amount":1000,"ownerEmail":"test@example.com",...}'

# 6. Check SendGrid activity
# Visit: https://app.sendgrid.com/email_activity
```

✅ **All checks passing?** → Ready for production!  
❌ **Any failures?** → Review checklist and fix issues

---

**Last Updated:** [Date]  
**Next Review:** [Date + 3 months]
