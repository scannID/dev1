# Platform Activity Chart - Tabs Implementation

## Overview
Updated the **Platform Activity** chart (MetricsHero component) on the admin console Overview page to show activity for **Restaurants** and **Properties** with appropriate sub-tabs and context-aware labels.

## Implementation Location
**Component:** `admin-console/src/components/MetricsHero.tsx`  
**Visible on:** Admin Console → Overview (Dashboard) page  
**Widget:** "Platform Activity - Active Scans & Orders" chart

## UI Structure

### Main Tabs
Located between the chart title and time range selector:

1. **Restaurants**
   - Shows restaurant menu QR scans and orders
   - No sub-tabs

2. **Properties** 
   - Has TWO sub-tabs for different property scan types

### Properties Sub-Tabs

When "Properties" is selected, two additional sub-tabs appear:

#### 1. Gate Scan (Hunters)
Tracks property-level QR scans from house hunters viewing vacant units:
- **Blue line:** "Property Views" (people viewing vacant unit showcase)
- **Orange line:** "Inquiries" (follow-up actions/contacts)
- **Conversion:** View → Inquiry rate

#### 2. Rent Scan (Payments)
Tracks unit-level QR scans from tenants paying rent:
- **Blue line:** "Payment Scans" (tenants scanning to pay)
- **Orange line:** "Payments" (completed payments)
- **Conversion:** Scan → Payment rate

## Dynamic Labels

The chart labels change automatically based on the selected tab:

| Tab | Sub-Tab | Blue Line | Orange Line | Tooltip Labels |
|-----|---------|-----------|-------------|----------------|
| Restaurants | - | Scans | Orders | Scans / Orders |
| Properties | Gate Scan | Property Views | Inquiries | Views / Inquiries |
| Properties | Rent Scan | Payment Scans | Payments | Scans / Payments |

## UI Design

### Main Tabs
- **Style:** Pill buttons with blue active state
- **Background:** Muted gray when inactive
- **Active:** Primary blue background with white text
- **Font:** 12px, weight 600 (active) / 500 (inactive)

### Sub-Tabs (Properties only)
- **Style:** Smaller nested tabs
- **Background:** Card background with border
- **Active:** Primary blue background with white text
- **Font:** 11px, weight 600 (active) / 500 (inactive)
- **Labels:** 
  - "Gate Scan (Hunters)"
  - "Rent Scan (Payments)"

### Consistency
✅ Same chart visualization  
✅ Same time ranges (Hourly/Daily/Weekly/Monthly/Yearly)  
✅ Same colors (#5ac8fa blue, #f07848 orange)  
✅ Same graph behavior and interactions  
✅ Same tooltip hover effects  
✅ Only labels change based on context  

## Backend Integration

### API Endpoints Required

Three separate endpoints for the three contexts:

#### 1. Restaurant Scans & Orders
**Endpoint:** `GET /admin/analytics/scans-orders?range={range}`  
**Status:** ✅ Already implemented  
**Data:** Restaurant menu scans and completed orders

#### 2. Property Gate Scans (Hunters)
**Endpoint:** `GET /admin/analytics/property-gate-scans?range={range}`  
**Status:** ⏳ TO BE IMPLEMENTED  
**Data:**
- Blue line: Property-level QR scans (vacant unit showcase views)
- Orange line: Inquiry actions (contact clicks, inquiries submitted)
- Track: property_id, scan_type='GATE', scanned_at, device_id

#### 3. Property Rent Scans (Payments)
**Endpoint:** `GET /admin/analytics/property-rent-scans?range={range}`  
**Status:** ⏳ TO BE IMPLEMENTED  
**Data:**
- Blue line: Unit-level QR scans (rent payment page views)
- Orange line: Completed rent payments
- Track: unit_id, scan_type='RENT_PAYMENT', scanned_at, tenant_id

### Response Format (All endpoints)

```typescript
interface ScansOrdersSeries {
  range: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  scans: number[]      // Blue line data
  orders: number[]     // Orange line data (or inquiries/payments)
  yMax: number         // Max Y-axis value
  xLabels: string[]    // X-axis labels (times/dates)
}
```

### Range Query Parameter

| Range | Returned Data Points | X-Axis Labels |
|-------|---------------------|---------------|
| `hourly` | Last 24 hours | "8a", "12p", "4p", etc. |
| `daily` | Last 28 days | "Mon 1", "Tue 2", etc. |
| `weekly` | Last 16 weeks | "W1", "W2", etc. |
| `monthly` | Last 12 months | "Jan", "Feb", etc. |
| `yearly` | Last 5 years | "2020", "2021", etc. |

## Code Changes

### Files Modified

#### 1. `admin-console/src/components/MetricsHero.tsx`
- Added `moduleTab` state ('restaurants' | 'properties')
- Added `propertySubTab` state ('gate' | 'rent')
- Added main tab UI between title and range selector
- Added conditional sub-tabs (shown only when Properties selected)
- Implemented `getLabels()` function for context-aware labels
- Updated data loading logic to call different APIs
- Updated useEffect dependencies to include tab states

#### 2. `admin-console/src/api/services.ts`
- Added `getPropertyGateScans()` method (placeholder)
- Added `getPropertyRentScans()` method (placeholder)
- Both call respective backend endpoints (to be implemented)

## Database Requirements

### New Tables (Suggested)

```sql
-- Property QR scan tracking
CREATE TABLE rent_qr_scan_events (
    id BIGSERIAL PRIMARY KEY,
    property_id VARCHAR(36) NOT NULL,
    unit_id VARCHAR(36),  -- nullable for property-level scans
    scan_type VARCHAR(20) NOT NULL,  -- 'GATE_SCAN' or 'RENT_PAYMENT'
    scanned_at TIMESTAMP NOT NULL,
    device_id VARCHAR(255),
    user_agent VARCHAR(512),
    ip_address VARCHAR(45),
    -- Indexes
    INDEX idx_scans_property (property_id, scanned_at),
    INDEX idx_scans_unit (unit_id, scanned_at),
    INDEX idx_scans_type (scan_type, scanned_at)
);
```

### Tracking Logic

**Gate Scans (Property Views):**
- Record scan when: User scans property QR → vacant units showcase page loads
- Property ID from QR code
- Track unique devices/sessions for conversion

**Rent Payment Scans:**
- Record scan when: Tenant scans unit QR → rent payment page loads
- Unit ID from QR code
- Match with actual payment completion for conversion rate

## Backend Implementation Checklist

### For Property Gate Scans

- [ ] Create `AdminRentAnalyticsController` or extend existing
- [ ] Implement `GET /admin/analytics/property-gate-scans`
- [ ] Query `rent_qr_scan_events` WHERE `scan_type = 'GATE_SCAN'`
- [ ] Group by time period (hour/day/week/month/year)
- [ ] Count scans (blue line)
- [ ] Count inquiries/actions (orange line) - track contact clicks or inquiry submissions
- [ ] Calculate conversion rate
- [ ] Return `ScansOrdersSeries` format

### For Property Rent Scans

- [ ] Implement `GET /admin/analytics/property-rent-scans`
- [ ] Query `rent_qr_scan_events` WHERE `scan_type = 'RENT_PAYMENT'`
- [ ] Group by time period
- [ ] Count scans (blue line)
- [ ] Count completed payments from `rent_payments` table (orange line)
- [ ] Calculate scan → payment conversion
- [ ] Return `ScansOrdersSeries` format

### Scan Recording

- [ ] Add middleware to record scans on:
  - Property QR scan → `/rent/property/:token` loads
  - Unit QR scan → `/rent/pay/:token` loads
- [ ] Store device fingerprint or IP for unique visitor counting
- [ ] Handle rate limiting to avoid duplicate scan recording

## Testing Checklist

- [ ] Main tabs switch correctly (Restaurants ↔ Properties)
- [ ] Sub-tabs appear ONLY when Properties is selected
- [ ] Sub-tabs switch correctly (Gate ↔ Rent)
- [ ] Labels update correctly on all tabs
- [ ] Restaurant data loads correctly (existing functionality)
- [ ] Property endpoints return mock/test data
- [ ] Chart renders with property data
- [ ] Time range selector works for all tabs
- [ ] Tooltip labels are context-appropriate
- [ ] Auto-refresh (5s poll) works for all tabs
- [ ] Loading states display correctly
- [ ] Error states display correctly
- [ ] Responsive layout works on mobile

## Current Status

### ✅ Completed (Frontend)
- Tab UI implementation
- Sub-tab UI for Properties
- Dynamic label system
- API method stubs
- Data loading logic with tab switching
- State management
- Visual design

### ⏳ Pending (Backend)
- Property gate scan tracking
- Rent payment scan tracking
- Database schema for scan events
- Analytics endpoints implementation
- Scan recording middleware
- Conversion rate calculation logic

## Notes

- **No breaking changes:** Restaurant functionality remains 100% unchanged
- **Graceful degradation:** Property tabs will show errors until backend is implemented
- **Same data format:** All three contexts use the same `ScansOrdersSeries` interface
- **Same visualization:** Graph rendering logic unchanged
- **Auto-refresh:** 5-second polling applies to all tabs
- **Real-time updates:** WebSocket updates can be added later for all contexts

## Usage

Once backend is implemented:

1. Admin opens Overview page
2. Sees Platform Activity chart defaulted to "Restaurants"
3. Clicks "Properties" tab → sees Gate Scan sub-tab selected by default
4. Views property viewing activity (hunters looking at vacant units)
5. Clicks "Rent Scan (Payments)" sub-tab
6. Views rent payment activity (tenants paying rent)
7. Can switch time ranges (Hourly/Daily/Weekly/Monthly/Yearly) for any context
8. Hover over data points to see detailed tooltips
9. Data auto-refreshes every 5 seconds

## Example Scenarios

### Restaurant Context
- **Blue line spike at lunch:** Many menu scans
- **Orange line follows:** Orders being placed
- **Conversion:** 30% of scans convert to orders

### Property Gate Scan Context
- **Blue line spike on weekends:** House hunters viewing properties
- **Orange line:** Inquiry contacts submitted
- **Conversion:** 15% of views result in inquiries

### Property Rent Scan Context
- **Blue line spike around 5th of month:** Tenants scanning to pay rent
- **Orange line:** Actual payments completed
- **Conversion:** 85% of scans result in payment
