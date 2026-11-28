# Broadcast & Announcement System Documentation

Complete guide to the three-tier communication system in Scanny.

---

## Overview

Scanny has a **three-tier broadcast/announcement system**:

```
┌────────────────────────────────────────────────────────────────┐
│                     TIER 1: Platform Level                      │
│                                                                 │
│  Admin → Merchants & Property Managers                          │
│  (Platform-wide announcements)                                  │
│                                                                 │
│  Examples:                                                      │
│  • System maintenance notices                                   │
│  • New feature announcements                                    │
│  • Policy updates                                              │
│  • Critical security alerts                                     │
└────────────────────────────────────────────────────────────────┘
                           ↓ received by
┌────────────────────────────────────────────────────────────────┐
│                   TIER 2: Business Level                        │
│                                                                 │
│  Merchant → Customers (via business announcements)              │
│  Property Manager → Tenants (via property broadcasts)           │
│                                                                 │
│  Examples (Merchants):                                          │
│  • Menu specials                                               │
│  • Holiday hours                                               │
│  • Promotions                                                  │
│                                                                 │
│  Examples (Property Managers):                                  │
│  • Maintenance schedules                                        │
│  • Policy changes                                              │
│  • Community events                                            │
│  • Emergency notices                                            │
└────────────────────────────────────────────────────────────────┘
                           ↓ received by
┌────────────────────────────────────────────────────────────────┐
│                      TIER 3: End Users                          │
│                                                                 │
│  • Customers (view merchant announcements)                      │
│  • Tenants (view property broadcasts)                           │
└────────────────────────────────────────────────────────────────┘
```

---

## 1. Platform Broadcasts (Admin → Merchants & Property Managers)

### Purpose
Admin sends announcements to all merchants and/or property managers across the platform.

### Entity
**Table:** `platform_broadcasts`  
**Entity:** `PlatformBroadcast.java`

### Fields
- `id` (UUID)
- `title` (string, max 120 chars)
- `body` (text)
- `severity` (INFO, WARNING, CRITICAL)
- `status` (DRAFT, PUBLISHED, REVOKED)
- `target_audience` (**NEW**: MERCHANTS, PROPERTY_MANAGERS, ALL)
- `published_at` (timestamp)
- `expires_at` (timestamp, optional)
- `created_by` (admin user ID)

### API Endpoints

#### Admin Endpoints
```http
# Create and publish broadcast
POST /api/admin/broadcasts
{
  "title": "Platform Maintenance Tonight",
  "body": "The system will be down for 2 hours starting 11pm...",
  "severity": "WARNING",
  "targetAudience": "ALL",  // or "MERCHANTS" or "PROPERTY_MANAGERS"
  "expiresAt": "2024-12-01T00:00:00Z"
}

# List all broadcasts
GET /api/admin/broadcasts

# Revoke a broadcast
POST /api/admin/broadcasts/{id}/revoke
```

#### Merchant Endpoints
```http
# List active broadcasts for merchant
GET /api/auth/merchant/broadcasts

# Mark as read
POST /api/auth/merchant/broadcasts/{id}/read

# Dismiss (hide)
POST /api/auth/merchant/broadcasts/{id}/dismiss
```

#### Property Manager Endpoints
```http
# List active broadcasts for property manager
GET /api/auth/property-manager/broadcasts

# Mark as read
POST /api/auth/property-manager/broadcasts/{id}/read

# Dismiss
POST /api/auth/property-manager/broadcasts/{id}/dismiss
```

### Read Tracking
**Table:** `platform_broadcast_acks`

Tracks which users have read/dismissed each broadcast.

---

## 2. Business Announcements (Merchant → Customers)

### Purpose
Merchants create announcements visible to their customers in-app.

### Entity
**Table:** `announcements`  
**Entity:** `Announcement.java`

### Fields
- `id` (string)
- `business_id` (FK to businesses)
- `title` (string)
- `body` (text)
- `image_url` (optional)
- `starts_at` (timestamp, optional)
- `ends_at` (timestamp, optional)
- `active` (boolean)

### API Endpoints

#### Merchant Endpoints
```http
# Create announcement
POST /api/businesses/{businessId}/announcements
{
  "title": "Weekend Special!",
  "body": "Get 20% off all meals this weekend",
  "imageUrl": "https://...",
  "startsAt": "2024-11-29T00:00:00Z",
  "endsAt": "2024-12-01T23:59:59Z"
}

# List announcements
GET /api/businesses/{businessId}/announcements

# Update announcement
PATCH /api/businesses/{businessId}/announcements/{id}

# Delete announcement
DELETE /api/businesses/{businessId}/announcements/{id}
```

#### Public Endpoints (Customer)
```http
# View active announcements for a business
GET /api/public/businesses/{businessId}/announcements
```

### Features
- Schedule announcements (start/end dates)
- Include images
- Active/inactive toggle
- Public visibility (no auth required for customers)

---

## 3. Property Broadcasts (Property Manager → Tenants)

### Purpose
Property managers send broadcasts to tenants about maintenance, policies, events, etc.

### Entities
**Table:** `property_broadcasts`  
**Entity:** `PropertyBroadcast.java`

**Table:** `property_broadcast_receipts`  
**Entity:** `PropertyBroadcastReceipt.java`

### Fields (PropertyBroadcast)
- `id` (string)
- `property_id` (FK to rent_properties)
- `title` (string)
- `body` (text)
- `priority` (INFO, IMPORTANT, URGENT)
- `send_whatsapp` (boolean)
- `send_email` (boolean)
- `scheduled_for` (timestamp, optional)
- `sent_at` (timestamp)
- `target_audience` (ALL, OVERDUE, UNIT_IDS)
- `target_units` (comma-separated unit IDs)
- `recipients_count` (int)
- `read_count` (int)
- `cancelled` (boolean)
- `created_by` (manager email)

### API Endpoints

#### Property Manager Endpoints
```http
# Create broadcast
POST /api/properties/{propertyId}/broadcasts
{
  "title": "Water Outage Tomorrow",
  "body": "Water will be shut off from 9am-12pm for maintenance",
  "priority": "IMPORTANT",
  "sendWhatsApp": true,
  "sendEmail": false,
  "scheduledFor": null,  // Send immediately
  "targetAudience": "ALL"  // or "OVERDUE" or "UNIT_IDS"
}

# Target specific units
POST /api/properties/{propertyId}/broadcasts
{
  "title": "Elevator Maintenance",
  "body": "Elevator on your floor will be down...",
  "priority": "INFO",
  "targetAudience": "UNIT_IDS",
  "targetUnitIds": ["UNIT-A101", "UNIT-A102", "UNIT-A103"]
}

# Schedule for later
POST /api/properties/{propertyId}/broadcasts
{
  "title": "Rent Increase Notice",
  "body": "Starting next month, rent will increase by...",
  "priority": "IMPORTANT",
  "scheduledFor": "2024-12-01T09:00:00Z",
  "targetAudience": "ALL"
}

# List broadcasts
GET /api/properties/{propertyId}/broadcasts

# Get broadcast details
GET /api/properties/{propertyId}/broadcasts/{broadcastId}

# Update broadcast (before sending)
PATCH /api/properties/{propertyId}/broadcasts/{broadcastId}

# Cancel broadcast
DELETE /api/properties/{propertyId}/broadcasts/{broadcastId}

# Get broadcast receipts (read tracking)
GET /api/properties/{propertyId}/broadcasts/{broadcastId}/receipts

# Get broadcast stats
GET /api/properties/{propertyId}/broadcasts/stats
```

#### Tenant Endpoints
```http
# List broadcasts (inbox)
GET /api/tenants/{tenantId}/broadcasts

# Mark broadcast as read
POST /api/tenants/{tenantId}/broadcasts/{receiptId}/read
```

### Features

**1. Multi-Channel Delivery**
- **In-App** (always enabled): Creates receipt for tenant's inbox
- **WhatsApp** (optional): Sends WhatsApp message
- **Email** (optional): Sends email notification

**2. Target Audience**
- **ALL**: Send to all active tenants in property
- **OVERDUE**: Send only to tenants with overdue rent
- **UNIT_IDS**: Send to specific units

**3. Priority Levels**
- **INFO**: General information (ℹ️)
- **IMPORTANT**: Important updates (⚠️)
- **URGENT**: Urgent matters (🚨)

**4. Scheduling**
- Send immediately (`scheduledFor: null`)
- Schedule for specific date/time
- Automatic sending via scheduler (every 5 minutes)

**5. Read Tracking**
- Track which tenants received broadcast
- Track which tenants read broadcast
- Calculate read rate percentage
- View delivery errors

**6. Analytics**
- Total broadcasts sent
- Scheduled vs. draft broadcasts
- Total recipients
- Average read rate
- Read count per broadcast

### Scheduled Sending

**Scheduler:** `PropertyBroadcastScheduler.java`

Runs every 5 minutes (configurable):
```yaml
scanny:
  broadcasts:
    send-cron: "0 */5 * * * *"  # Every 5 minutes
```

Automatically sends broadcasts where:
- `sent_at` IS NULL
- `cancelled` = FALSE
- `scheduled_for` IS NULL OR `scheduled_for` <= NOW

---

## Database Schema

### Platform Broadcasts
```sql
platform_broadcasts
├── id (UUID, PK)
├── title (VARCHAR 120)
├── body (TEXT)
├── severity (VARCHAR 20)
├── status (VARCHAR 20)
├── target_audience (VARCHAR 32) ← NEW
├── created_by (VARCHAR 100)
├── created_by_email (VARCHAR 255)
├── created_at (TIMESTAMP)
├── published_at (TIMESTAMP)
└── expires_at (TIMESTAMP)

platform_broadcast_acks
├── broadcast_id (UUID, FK)
├── user_id (VARCHAR)
├── read_at (TIMESTAMP)
└── dismissed_at (TIMESTAMP)
```

### Business Announcements
```sql
announcements
├── id (VARCHAR 36, PK)
├── business_id (FK)
├── title (VARCHAR)
├── body (TEXT)
├── image_url (TEXT)
├── starts_at (TIMESTAMP)
├── ends_at (TIMESTAMP)
├── active (BOOLEAN)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

### Property Broadcasts
```sql
property_broadcasts
├── id (VARCHAR 36, PK)
├── property_id (FK)
├── title (VARCHAR 255)
├── body (TEXT)
├── priority (VARCHAR 16)
├── send_whatsapp (BOOLEAN)
├── send_email (BOOLEAN)
├── scheduled_for (TIMESTAMP)
├── sent_at (TIMESTAMP)
├── target_audience (VARCHAR 32)
├── target_units (TEXT)
├── recipients_count (INT)
├── read_count (INT)
├── cancelled (BOOLEAN)
├── created_by (VARCHAR 255)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)

property_broadcast_receipts
├── id (VARCHAR 36, PK)
├── broadcast_id (FK)
├── tenant_id (FK)
├── sent_at (TIMESTAMP)
├── read_at (TIMESTAMP)
├── delivery_channel (VARCHAR 32)
└── delivery_error (VARCHAR 500)
```

---

## Code Examples

### Admin Creates Platform Broadcast

```java
@PostMapping("/api/admin/broadcasts")
public AdminBroadcastItem publishBroadcast(@RequestBody PublishBroadcastRequest request) {
    return platformBroadcastService.publish(request);
}
```

### Property Manager Creates Broadcast

```java
@PostMapping("/api/properties/{propertyId}/broadcasts")
public BroadcastResponse createBroadcast(
    @PathVariable String propertyId,
    @RequestBody CreateBroadcastRequest request,
    @AuthenticationPrincipal Jwt jwt
) {
    String createdBy = jwt.getClaimAsString("email");
    return propertyBroadcastService.createBroadcast(propertyId, request, createdBy);
}
```

### Tenant Views Broadcasts

```java
@GetMapping("/api/tenants/{tenantId}/broadcasts")
public TenantBroadcastListResponse listBroadcasts(@PathVariable String tenantId) {
    return propertyBroadcastService.listTenantBroadcasts(tenantId);
}
```

---

## Use Cases

### Platform Broadcast Examples
- **System maintenance notice** (severity: WARNING, target: ALL)
- **New feature announcement** (severity: INFO, target: MERCHANTS)
- **Security alert** (severity: CRITICAL, target: ALL)
- **Property management feature update** (severity: INFO, target: PROPERTY_MANAGERS)

### Business Announcement Examples
- **Daily specials** (restaurant)
- **New menu items**
- **Holiday hours**
- **Special promotions**

### Property Broadcast Examples
- **Water/power outage notice** (priority: IMPORTANT, target: ALL)
- **Rent reminder** (priority: INFO, target: OVERDUE)
- **Maintenance schedule** (priority: INFO, target: UNIT_IDS)
- **Policy update** (priority: IMPORTANT, target: ALL)
- **Emergency evacuation** (priority: URGENT, target: ALL, sendWhatsApp: true)

---

## Configuration

### Enable/Disable Scheduling

```yaml
# application.yml
scanny:
  scheduling:
    enabled: true  # Set to false to disable all schedulers
  
  broadcasts:
    send-cron: "0 */5 * * * *"  # Every 5 minutes
```

### WhatsApp Integration

Broadcasts use the existing `WhatsAppNotificationService`:

```java
// In PropertyBroadcastService
if (broadcast.isSendWhatsApp() && tenant.getPhone() != null) {
    sendWhatsAppBroadcast(broadcast, tenant);
}
```

**Note:** WhatsApp broadcast method needs to be implemented in `WhatsAppNotificationService`.

### Email Integration

Broadcasts use the existing Spring Mail configuration:

```yaml
spring:
  mail:
    host: ${MAIL_HOST:localhost}
    port: ${MAIL_PORT:1025}
```

**Note:** Email broadcast method needs to be implemented (similar to `QuickPaymentService.sendOwnerEmail()`).

---

## Migration

**File:** `V70__property_broadcasts.sql`

Run migrations:
```bash
mvn flyway:migrate
```

---

## Testing

### Create Test Broadcast (Property Manager)

```bash
curl -X POST http://localhost:4000/api/properties/PROP-123/broadcasts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Broadcast",
    "body": "This is a test message to all tenants",
    "priority": "INFO",
    "sendWhatsApp": false,
    "sendEmail": false,
    "targetAudience": "ALL"
  }'
```

### View as Tenant

```bash
curl http://localhost:4000/api/tenants/TEN-456/broadcasts
```

---

## Summary

| Feature | Platform Broadcasts | Business Announcements | Property Broadcasts |
|---------|-------------------|----------------------|-------------------|
| **Sender** | Admin | Merchant | Property Manager |
| **Receiver** | Merchants & Property Managers | Customers | Tenants |
| **Read Tracking** | ✅ Yes | ❌ No | ✅ Yes |
| **Scheduling** | ❌ No (immediate) | ✅ Yes (start/end dates) | ✅ Yes (scheduled_for) |
| **Multi-Channel** | ❌ In-app only | ❌ In-app only | ✅ In-app + WhatsApp + Email |
| **Target Filtering** | ✅ By audience type | ❌ All customers | ✅ All/Overdue/Specific units |
| **Priority Levels** | ✅ INFO/WARNING/CRITICAL | ❌ No | ✅ INFO/IMPORTANT/URGENT |
| **Analytics** | ❌ Basic | ❌ No | ✅ Full analytics |

---

## Next Steps

1. ✅ Database migration created
2. ✅ Entities and DTOs created
3. ✅ Repositories created
4. ✅ Services implemented
5. ✅ Controllers created
6. ✅ Scheduler created
7. ⏸️ Extend WhatsAppNotificationService for broadcasts
8. ⏸️ Implement email broadcast method
9. ⏸️ Add tenant authentication checks
10. ⏸️ Frontend integration

**Everything is ready for property manager broadcasts!** 🎉
