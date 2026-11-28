# Admin Console QR Activity - Tabs Implementation

## Overview
Updated the QR Activity page in the admin console to show activity for both **Restaurants** and **Properties** with appropriate sub-tabs.

## Implementation

### Main Tabs
1. **Restaurants** (existing functionality)
   - Shows restaurant QR code scans
   - Orders from menu scans
   - Conversion rates
   - Same existing design and graph

2. **Properties** (new)
   - Two sub-tabs for different property QR scan types

### Properties Sub-Tabs

#### 1. House Hunters
Tracks property-level QR scans for vacant unit showcases:
- **Metrics:**
  - Total Scans Today
  - Unique Devices
  - Scan → View Rate (how many scans lead to viewing units)
  - Active Properties (with QR codes)
- **Chart:** Property QR Scans — Last 24 Hours
- **Table:** Top Properties by Scans
  - Columns: Property, QR Token, Scans, Views, Conversion

#### 2. Rent Payments
Tracks unit-level QR scans for rent collection:
- **Metrics:**
  - Total Scans Today
  - Unique Tenants
  - Scan → Payment Rate (how many scans lead to payments)
  - Active Units (with rent QR codes)
- **Chart:** Rent Payment QR Scans — Last 24 Hours
- **Table:** Top Units by Payment Scans
  - Columns: Property, Unit, QR Token, Scans, Payments

## UI/UX Design

### Tab Navigation
- **Main Tabs:** Pill-style navigation with icons
  - Restaurant icon (Store) + "Restaurants"
  - Building icon (Building2) + "Properties"
- **Active State:** Blue background with white text
- **Inactive State:** Transparent with muted text
- **Hover Effect:** Smooth transitions

### Sub-Tabs (Properties)
- Smaller, nested tabs
- "House Hunters" vs "Rent Payments"
- Card background with border
- Same active/inactive pattern

### Consistency
- ✅ Same metric card layout
- ✅ Same chart component (QRActivityChart)
- ✅ Same table design
- ✅ Same color scheme
- ✅ Same typography
- ✅ No design changes to existing functionality

## Files Modified

### admin-console/src/pages/QRActivityPage.tsx
- Added state for tab management (`activeTab` and `subTab`)
- Created tab navigation UI
- Extracted property activity into `PropertyQRActivity` component
- Maintained all existing restaurant functionality
- Added placeholder data structure for property scans

### admin-console/src/AdminApp.tsx
- Updated eyebrow from "Admin · Restaurants" to "Admin · Platform"
- Reflects that QR Activity now covers both restaurants and properties

## Data Structure (To Be Implemented)

The component is ready to receive data from these future hooks:

```typescript
// House Hunters
interface HunterScanData {
  totalScansToday: number
  uniqueDevices: number
  viewRate: number
  activeProperties: number
  hourly: HourlyData[]
  topProperties: PropertyScanSummary[]
}

// Rent Payments
interface PaymentScanData {
  totalScansToday: number
  uniqueTenants: number
  paymentRate: number
  activeUnits: number
  hourly: HourlyData[]
  topUnits: UnitScanSummary[]
}
```

## Backend Requirements (TODO)

To fully implement this feature, the backend needs:

1. **QR Scan Tracking for Properties**
   - Track property-level QR scans (vacant units showcase)
   - Track unit-level QR scans (rent payment)
   - Store: timestamp, device/IP, QR token, property/unit ID

2. **API Endpoints**
   - `GET /api/admin/rent/qr-activity/hunters`
     - Summary metrics
     - Hourly scan data (last 24h)
     - Top properties by scans
   - `GET /api/admin/rent/qr-activity/payments`
     - Summary metrics  
     - Hourly scan data (last 24h)
     - Top units by payment scans

3. **Database Tables**
   - Similar to `qr_scan_events` for restaurants
   - Consider: `rent_qr_scan_events` with columns:
     - id, property_id, unit_id (nullable), scan_type (PROPERTY_VIEW | RENT_PAYMENT), scanned_at, device_id/IP

## Current Status

✅ **Completed:**
- UI/UX implementation with tabs
- Component structure
- Design consistency maintained
- Placeholder data ready

⏳ **Pending:**
- Backend API for property scan tracking
- Backend API for rent payment scan tracking
- Data hooks integration
- Real data population

## Testing Checklist

- [ ] Tab switching works smoothly
- [ ] Sub-tabs appear only on Properties tab
- [ ] Restaurant tab shows existing data correctly
- [ ] All charts and tables render properly
- [ ] Responsive design works on mobile
- [ ] Icons display correctly
- [ ] Active states are clear
- [ ] Empty states show "No data yet — coming soon"

## Notes

- The existing restaurant QR activity functionality is **completely unchanged**
- All existing graphs, tables, and metrics work exactly as before
- The design is consistent - same cards, same charts, same tables
- Ready for backend implementation when tracking is added
- Property data will be populated automatically once backend is ready
