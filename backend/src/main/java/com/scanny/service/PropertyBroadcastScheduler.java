package com.scanny.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Scheduled job to send pending property broadcasts.
 * 
 * <p>Runs every 5 minutes to check for broadcasts that are scheduled for delivery.
 */
@Component
@ConditionalOnProperty(value = "scanny.scheduling.enabled", havingValue = "true", matchIfMissing = true)
public class PropertyBroadcastScheduler {

    private static final Logger log = LoggerFactory.getLogger(PropertyBroadcastScheduler.class);

    private final PropertyBroadcastService broadcastService;

    public PropertyBroadcastScheduler(PropertyBroadcastService broadcastService) {
        this.broadcastService = broadcastService;
    }

    /**
     * Send pending broadcasts every 5 minutes.
     * Cron: 0 star slash 5 star star star star = At minute 0, 5, 10, 15, 20, 25, etc.
     */
    @Scheduled(cron = "0 */5 * * * *")
    public void sendPendingBroadcasts() {
        try {
            log.debug("Running property broadcast scheduler");
            broadcastService.sendPendingBroadcasts();
        } catch (Exception e) {
            log.error("Error in property broadcast scheduler", e);
        }
    }
}
