package com.scanny.controller;

import com.scanny.dto.PlatformBroadcastDtos;
import com.scanny.service.PlatformBroadcastService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Property manager endpoint for receiving platform broadcasts from admins.
 * 
 * <p>Similar to MerchantBroadcastController but for property managers.
 */
@RestController
@RequestMapping("/api/auth/property-manager/broadcasts")
public class PropertyManagerBroadcastController {

    private final PlatformBroadcastService platformBroadcastService;

    public PropertyManagerBroadcastController(PlatformBroadcastService platformBroadcastService) {
        this.platformBroadcastService = platformBroadcastService;
    }

    /**
     * List all active platform broadcasts for the authenticated property manager.
     */
    @GetMapping
    public PlatformBroadcastDtos.MerchantBroadcastListResponse list() {
        // Note: PlatformBroadcastService.listForMerchant() works for both merchants and property managers
        // because it uses the user's Keycloak ID, not merchant-specific logic
        return platformBroadcastService.listForPropertyManagers();
    }

    /**
     * Mark a broadcast as read.
     */
    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable UUID id) {
        platformBroadcastService.markRead(id);
    }

    /**
     * Dismiss a broadcast (hide from inbox).
     */
    @PostMapping("/{id}/dismiss")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void dismiss(@PathVariable UUID id) {
        platformBroadcastService.dismiss(id);
    }
}
