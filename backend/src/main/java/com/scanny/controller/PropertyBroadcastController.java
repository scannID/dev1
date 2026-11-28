package com.scanny.controller;

import com.scanny.dto.PropertyBroadcastDtos.*;
import com.scanny.service.PropertyBroadcastService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/**
 * Property manager broadcast endpoints.
 * 
 * <p>Allows property managers to send announcements to tenants.
 */
@RestController
@RequestMapping("/api/properties/{propertyId}/broadcasts")
public class PropertyBroadcastController {

    private final PropertyBroadcastService broadcastService;

    public PropertyBroadcastController(PropertyBroadcastService broadcastService) {
        this.broadcastService = broadcastService;
    }

    @PostMapping
    public ResponseEntity<BroadcastResponse> createBroadcast(
            @PathVariable String propertyId,
            @Valid @RequestBody CreateBroadcastRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        // TODO: Add property access check
        String createdBy = jwt != null ? jwt.getClaimAsString("email") : "system";
        BroadcastResponse response = broadcastService.createBroadcast(propertyId, request, createdBy);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<BroadcastListResponse> listBroadcasts(@PathVariable String propertyId) {
        // TODO: Add property access check
        return ResponseEntity.ok(broadcastService.listBroadcasts(propertyId));
    }

    @GetMapping("/{broadcastId}")
    public ResponseEntity<BroadcastResponse> getBroadcast(
            @PathVariable String propertyId,
            @PathVariable String broadcastId
    ) {
        // TODO: Add property access check
        return ResponseEntity.ok(broadcastService.getBroadcast(broadcastId));
    }

    @PatchMapping("/{broadcastId}")
    public ResponseEntity<BroadcastResponse> updateBroadcast(
            @PathVariable String propertyId,
            @PathVariable String broadcastId,
            @Valid @RequestBody UpdateBroadcastRequest request
    ) {
        // TODO: Add property access check
        return ResponseEntity.ok(broadcastService.updateBroadcast(broadcastId, request));
    }

    @DeleteMapping("/{broadcastId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelBroadcast(
            @PathVariable String propertyId,
            @PathVariable String broadcastId
    ) {
        // TODO: Add property access check
        broadcastService.cancelBroadcast(broadcastId);
    }

    @GetMapping("/{broadcastId}/receipts")
    public ResponseEntity<BroadcastReceiptsResponse> getBroadcastReceipts(
            @PathVariable String propertyId,
            @PathVariable String broadcastId
    ) {
        // TODO: Add property access check
        return ResponseEntity.ok(broadcastService.getBroadcastReceipts(broadcastId));
    }

    @GetMapping("/stats")
    public ResponseEntity<BroadcastStatsResponse> getBroadcastStats(@PathVariable String propertyId) {
        // TODO: Add property access check
        return ResponseEntity.ok(broadcastService.getBroadcastStats(propertyId));
    }
}
