package com.scanny.controller;

import com.scanny.dto.PropertyBroadcastDtos.*;
import com.scanny.service.PropertyBroadcastService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Tenant broadcast endpoints (read-only inbox).
 * 
 * <p>Allows tenants to view broadcasts sent to them.
 */
@RestController
@RequestMapping("/api/tenants/{tenantId}/broadcasts")
public class TenantBroadcastController {

    private final PropertyBroadcastService broadcastService;

    public TenantBroadcastController(PropertyBroadcastService broadcastService) {
        this.broadcastService = broadcastService;
    }

    // ── List Broadcasts (Tenant Inbox) ───────────────────────────────────────

    @GetMapping
    public ResponseEntity<TenantBroadcastListResponse> listBroadcasts(@PathVariable String tenantId) {
        // TODO: Add tenant authentication check
        return ResponseEntity.ok(broadcastService.listTenantBroadcasts(tenantId));
    }

    // ── Mark Broadcast as Read ────────────────────────────────────────────────

    @PostMapping("/{receiptId}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markBroadcastRead(
            @PathVariable String tenantId,
            @PathVariable String receiptId
    ) {
        // TODO: Verify tenant owns this receipt
        broadcastService.markBroadcastRead(receiptId);
    }
}
