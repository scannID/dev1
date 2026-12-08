package com.scanny.controller;

import com.scanny.integration.IntegrationReadinessService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/integrations")
public class IntegrationReadinessController {

    private final IntegrationReadinessService readinessService;

    public IntegrationReadinessController(IntegrationReadinessService readinessService) {
        this.readinessService = readinessService;
    }

    /** Ops view: which rails are stub vs live-ready. */
    @GetMapping("/readiness")
    public Map<String, Object> readiness() {
        List<IntegrationReadinessService.IntegrationStatus> items = readinessService.list();
        long stub = items.stream().filter(i -> "stub".equalsIgnoreCase(i.mode())).count();
        long live = items.stream().filter(IntegrationReadinessService.IntegrationStatus::liveReady).count();
        return Map.of(
                "integrations", items,
                "summary", Map.of(
                        "total", items.size(),
                        "stubMode", stub,
                        "liveReady", live
                )
        );
    }
}
