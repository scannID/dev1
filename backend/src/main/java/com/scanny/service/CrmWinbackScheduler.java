package com.scanny.service;

import com.scanny.crm.CrmWhatsAppTemplates;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reminds inactive consented diners about unused merchant-issued offers only.
 * Does not mint new gifts — gifting is merchant/admin initiated.
 */
@Component
public class CrmWinbackScheduler {

    private static final Logger log = LoggerFactory.getLogger(CrmWinbackScheduler.class);

    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final CrmOfferService offerService;
    private final CrmMessagingService messagingService;
    private final int inactiveDays;

    public CrmWinbackScheduler(
            RestaurantCustomerMembershipRepository membershipRepository,
            CrmOfferService offerService,
            CrmMessagingService messagingService,
            @Value("${scanny.crm.winback.inactive-days:7}") int inactiveDays
    ) {
        this.membershipRepository = membershipRepository;
        this.offerService = offerService;
        this.messagingService = messagingService;
        this.inactiveDays = Math.max(1, inactiveDays);
    }

    @Scheduled(cron = "${scanny.crm.winback.cron:0 0 10 * * *}")
    @Transactional
    public void runWinback() {
        Instant cutoff = Instant.now().minus(inactiveDays, ChronoUnit.DAYS);
        List<RestaurantCustomerMembership> stale = membershipRepository.findAllInactiveConsented(cutoff);
        int sent = 0;
        for (RestaurantCustomerMembership membership : stale) {
            try {
                var unused = offerService.unusedIssuedForMembership(membership.getId());
                if (unused.isEmpty()) {
                    continue;
                }
                String name = CrmMessagingService.displayName(membership);
                String code = unused.get(0).getCode();
                String preview = "You still have offer code " + code
                        + " waiting — come back before it expires.";
                if (messagingService.sendIfConsented(
                        membership,
                        CrmMessagingService.TYPE_UNUSED_OFFER,
                        CrmWhatsAppTemplates.UNUSED_OFFER,
                        List.of(name, code),
                        preview,
                        true
                )) {
                    sent++;
                }
            } catch (Exception ex) {
                log.warn("Win-back reminder failed for membership {}: {}", membership.getId(), ex.getMessage());
            }
        }
        if (sent > 0) {
            log.info("CRM unused-offer reminders sent {} (candidates={})", sent, stale.size());
        }
    }
}
