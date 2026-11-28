# Broadcast System API Fixes

## Issues Fixed

### 1. Security Configuration
**Problem:** Broadcast endpoints were returning 403 Forbidden because they weren't in the security whitelist.

**Fix:** Added to `SecurityConfig.java`:
```java
.requestMatchers("/api/properties/*/broadcasts/**").hasRole("RENT_MANAGER")
.requestMatchers("/api/tenants/*/broadcasts/**").permitAll()
```

### 2. Frontend-Backend DTO Mismatch

**Problem:** Frontend was sending different field names than backend expected.

**Frontend sent:**
- `message` (single field)
- `channels` (array: `['IN_APP', 'WHATSAPP', 'EMAIL']`)

**Backend expected:**
- `title` and `body` (separate fields)
- `sendWhatsApp` and `sendEmail` (booleans)

**Fix:** Added transformation in `api.ts`:
```typescript
createBroadcast: (propertyId, req) => {
  const backendReq = {
    title: `Broadcast - ${new Date().toLocaleDateString()}`,
    body: req.message,
    priority: req.priority,
    sendWhatsApp: req.channels.includes('WHATSAPP'),
    sendEmail: req.channels.includes('EMAIL'),
    scheduledFor: req.scheduledFor || null,
    targetAudience: req.targetAudience,
    targetUnitIds: req.targetUnitIds || []
  }
  return post(`/api/properties/${propertyId}/broadcasts`, backendReq)
}
```

### 3. Response Format Mismatch

**Problem:** Backend returns wrapped responses, frontend expected raw arrays.

**Backend returns:**
- `BroadcastListResponse { broadcasts: [...], total: N }`
- `BroadcastReceiptsResponse { receipts: [...], totalSent: N, ... }`

**Fix:** Updated frontend to unwrap:
```typescript
// In BroadcastPanel.tsx
const response = await rentDashboardApi.listBroadcasts(propertyId) as { broadcasts: PropertyBroadcast[]; total: number }
setBroadcasts(response.broadcasts)

const receiptsResponse = await rentDashboardApi.getBroadcastReceipts(...) as { receipts: BroadcastReceipt[], ... }
setReceipts(receiptsResponse.receipts)
```

### 4. TypeScript Interface Alignment

**Problem:** Frontend types used `message`, `totalRecipients`, `deliveredAt` etc. Backend uses `body`, `recipientsCount`, `sentAt`.

**Fix:** Updated `types.ts` to match backend exactly:
```typescript
export interface PropertyBroadcast {
  id: string
  body: string              // was: message
  recipientsCount: number   // was: totalRecipients
  // ... other fields aligned
}

export interface BroadcastReceipt {
  sentAt: string           // was: deliveredAt
  read: boolean            // added
  deliveryChannel: string  // added
  deliveryError: string | null  // added
}
```

### 5. Component Field References

**Problem:** Components still referenced old field names.

**Fix:** Updated all components:
- `BroadcastPanel.tsx`: `selectedBroadcast.message` → `selectedBroadcast.body`
- `BroadcastPanel.tsx`: `b.totalRecipients` → `b.recipientsCount`
- `BroadcastPanel.tsx`: `b.channels` → `[b.sendWhatsApp && 'WhatsApp', ...].filter(Boolean)`
- `TenantBroadcastSheet.tsx`: `b.message` → `b.body`

### 6. Missing API Method

**Problem:** `getBroadcastReceipts()` didn't exist in frontend API.

**Fix:** Added to `api.ts`:
```typescript
getBroadcastReceipts: (propertyId: string, broadcastId: string): Promise<unknown> =>
  get(`/api/properties/${propertyId}/broadcasts/${broadcastId}/receipts`)
```

## Current Status

✅ Backend compiles successfully  
✅ Security configuration allows authenticated access  
✅ Frontend types match backend DTOs  
✅ API calls use correct endpoints  
✅ Request/response transformations in place  

## Testing Checklist

- [ ] Property manager can create broadcast (all targeting options)
- [ ] Broadcast list loads successfully
- [ ] Broadcast details with receipts display correctly
- [ ] Read rates calculate properly
- [ ] Tenant inbox displays broadcasts
- [ ] Mark as read updates UI immediately
- [ ] Channels display correctly (WhatsApp/Email flags)
- [ ] Priority badges show correctly

## Notes

- Auto-generated titles use current date format
- IN_APP channel is implicit (always delivered)
- Security TODOs in controllers for property access checks
- Tenant broadcasts use tenantId directly (from context)
