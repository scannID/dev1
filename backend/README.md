# Scanny Backend (Java + Spring Boot + PostgreSQL)

REST API for QR-linked businesses, catalog items, orders, and payments.

## Prerequisites

- Java 21+
- Maven 3.9+
- Docker (for PostgreSQL)
- Keycloak 26.0.7 (bundled)

## Quick start

```bash
# 1. Start PostgreSQL
cd backend
docker compose up -d

# 2. Start Keycloak (authentication server)
cd keycloak-26.0.7
bin\kc.bat start-dev  # Windows
# OR
bin/kc.sh start-dev   # Linux/Mac

# 3. Run the API (port 4000)
./mvnw spring-boot:run
```

**Access Points:**

- API: `http://localhost:4000`
- Health: `http://localhost:4000/health`
- Keycloak Admin: `http://localhost:8080`

## 📧 Email System

Scanny uses **Keycloak** for account creation and invitation emails, and **Spring Mail** for business operations.

**Quick Setup:** Follow the **[Email Quick Start Guide](EMAIL_QUICKSTART.md)** to set up emails in 5 minutes.

**Full Documentation:** See **[Email Documentation Index](EMAIL_DOCUMENTATION_INDEX.md)** for:

- Local development with MailHog
- Production deployment with SendGrid
- Custom email templates
- Troubleshooting guides

**Email Features:**

- ✅ Merchant account verification emails
- ✅ Admin & staff invitation emails with password setup
- ✅ Password reset emails
- ✅ Security alert emails (failed logins, password changes)
- ✅ Quick Payment QR owner notifications
- ⏸️ Ticket confirmation emails (service exists but not active)

## Configuration

Edit `src/main/resources/application.yml`:

| Setting           | Default                                   |
| ----------------- | ----------------------------------------- |
| Server port       | `4000`                                    |
| Database          | `jdbc:postgresql://localhost:5432/scanit` |
| DB user/password  | `scanit` / `scanit`                       |
| Customer URL base | `https://scanny.app`                      |

## API endpoints

```text
GET    /health
GET    /api/businesses
POST   /api/businesses
GET    /api/qr/:qrToken
GET    /api/businesses/:businessId
GET    /api/businesses/:businessId/menu?qr=:qrToken
GET    /api/businesses/:businessId/orders
POST   /api/businesses/:businessId/orders
PATCH  /api/orders/:orderId
```

## Create business

```json
POST /api/businesses
{
  "ownerName": "Sarah",
  "businessName": "Sarah Fashion House",
  "phone": "+256701111111",
  "type": "Boutique"
}
```

## Create order

```json
POST /api/businesses/kampala-grill/orders
{
  "customer": {
    "name": "Allan",
    "phone": "+256700000000",
    "location": "Table 4",
    "note": "No onions"
  },
  "items": [
    { "itemId": "beef-plate", "quantity": 2 }
  ]
}
```

## Database

Flyway migrations live in `src/main/resources/db/migration/`. Seed data includes sample businesses from the frontend demo.

## 📚 Documentation

### Email System

- **[Email Documentation Index](EMAIL_DOCUMENTATION_INDEX.md)** - Start here for email setup
- **[Email Quick Start](EMAIL_QUICKSTART.md)** - 5-minute local setup
- **[Keycloak Email Setup](KEYCLOAK_EMAIL_SETUP.md)** - Complete Keycloak guide
- **[SendGrid Integration](SENDGRID_INTEGRATION_GUIDE.md)** - Production email with SendGrid
- **[Production Checklist](EMAIL_PRODUCTION_CHECKLIST.md)** - Pre-launch verification
- **[Email Reference](EMAIL_SYSTEM_REFERENCE.md)** - Developer quick reference

### Architecture

- Authentication: Keycloak (OAuth2/OIDC)
- Database: PostgreSQL with Flyway migrations
- Email: Keycloak (account management) + Spring Mail (business operations)
- Payments: Stub (dev) / MTN MoMo / Airtel Money (prod)

## Project Structure

```
backend/
├── src/main/java/com/scanny/
│   ├── controller/        # REST API endpoints
│   ├── service/           # Business logic
│   │   ├── KeycloakAdminService.java      # Keycloak email integration
│   │   ├── TicketMailService.java         # Ticket emails
│   │   └── QuickPaymentService.java       # QR payment emails
│   ├── entity/            # JPA entities
│   ├── repository/        # Data access
│   ├── dto/              # Request/Response objects
│   ├── security/         # Auth filters & config
│   └── config/           # Spring configuration
│
├── src/main/resources/
│   ├── application.yml              # Main config
│   ├── application-prod.yml         # Production overrides
│   └── db/migration/                # Flyway SQL scripts
│
├── keycloak-26.0.7/
│   ├── bin/                         # Keycloak executables
│   ├── conf/                        # Keycloak configuration
│   └── themes/scanny/email/         # Custom email templates ✨
│       ├── html/                    # HTML email templates
│       ├── text/                    # Plain text versions
│       └── messages/                # Email message properties
│
├── scripts/
│   ├── configure-keycloak-email.ps1 # Windows email setup script
│   └── configure-keycloak-email.sh  # Linux/Mac email setup script
│
└── README.md                        # This file
```
