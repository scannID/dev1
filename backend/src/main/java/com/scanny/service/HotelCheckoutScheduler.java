package com.scanny.service;

import com.scanny.entity.Business;
import com.scanny.model.enums.BusinessType;
import com.scanny.repository.BusinessRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Nightly hotel sweep: when a booked/occupied stay period ends without renewal,
 * free the room ({@code VACANT}) so it shows again for customer rebooking.
 * If another future booking exists, keep it {@code BOOKED}/{@code OCCUPIED}.
 *
 * Default: 00:15 each night. Override with {@code scanny.hotel.checkout-cron}.
 */
@Component
public class HotelCheckoutScheduler {

    private static final Logger log = LoggerFactory.getLogger(HotelCheckoutScheduler.class);

    private final BusinessRepository businessRepository;
    private final HotelOpsService hotelOpsService;

    public HotelCheckoutScheduler(
            BusinessRepository businessRepository,
            HotelOpsService hotelOpsService
    ) {
        this.businessRepository = businessRepository;
        this.hotelOpsService = hotelOpsService;
    }

    @Scheduled(cron = "${scanny.hotel.checkout-cron:0 15 0 * * *}")
    public void markOverdueCheckouts() {
        List<Business> hotels = businessRepository.findByType(BusinessType.HOTEL);
        if (hotels.isEmpty()) {
            return;
        }

        int totalReleased = 0;
        for (Business hotel : hotels) {
            try {
                int changed = hotelOpsService.markOverdueCheckouts(hotel.getId());
                if (changed > 0) {
                    log.info(
                            "Hotel stay sweep: updated {} room(s) for business {}",
                            changed,
                            hotel.getId()
                    );
                    totalReleased += changed;
                }
            } catch (Exception ex) {
                log.error("Hotel stay sweep failed for business {}: {}", hotel.getId(), ex.getMessage(), ex);
            }
        }

        if (totalReleased > 0) {
            log.info(
                    "Hotel stay sweep complete: {} room(s) updated across {} hotel(s)",
                    totalReleased,
                    hotels.size()
            );
        }
    }
}
