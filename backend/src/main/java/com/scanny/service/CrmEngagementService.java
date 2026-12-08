package com.scanny.service;

import com.scanny.crm.CrmWhatsAppTemplates;
import com.scanny.entity.Business;
import com.scanny.entity.Order;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.util.PhoneUtils;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Post-order CRM side effects: soft membership, feedback WhatsApp, loyalty points.
 * Gift codes are merchant-sent via {@link CrmGiftService}, not auto-issued here.
 */
@Service
public class CrmEngagementService {

    private static final Logger log = LoggerFactory.getLogger(CrmEngagementService.class);

    private final RestaurantCustomerService restaurantCustomerService;
    private final CrmMessagingService messagingService;
    private final CrmLoyaltyService loyaltyService;
    private final BusinessRepository businessRepository;
    private final RestaurantCustomerMembershipRepository membershipRepository;

    public CrmEngagementService(
            RestaurantCustomerService restaurantCustomerService,
            CrmMessagingService messagingService,
            CrmLoyaltyService loyaltyService,
            BusinessRepository businessRepository,
            RestaurantCustomerMembershipRepository membershipRepository
    ) {
        this.restaurantCustomerService = restaurantCustomerService;
        this.messagingService = messagingService;
        this.loyaltyService = loyaltyService;
        this.businessRepository = businessRepository;
        this.membershipRepository = membershipRepository;
    }

    @Transactional
    public void onOrderCreated(Order order, boolean marketingOptIn, String referralCode) {
        if (order.getBusiness() == null) {
            return;
        }
        try {
            restaurantCustomerService.upsertFromOrder(
                    order.getBusiness().getId(),
                    order.getCustomerPhone(),
                    order.getCustomerName(),
                    marketingOptIn,
                    referralCode
            );
        } catch (Exception ex) {
            log.warn("CRM onOrderCreated failed for {}: {}", order.getId(), ex.getMessage());
        }
    }

    @Transactional
    public void onOrderPaid(Order order) {
        try {
            loyaltyService.awardPointsForPaidOrder(order);
        } catch (Exception ex) {
            log.warn("CRM loyalty earn failed for {}: {}", order.getId(), ex.getMessage());
        }
    }

    @Transactional
    public void onOrderReadyOrCompleted(Order order) {
        if (order.getBusiness() == null) {
            return;
        }
        try {
            Business business = businessRepository.findById(order.getBusiness().getId()).orElse(null);
            if (business == null) {
                return;
            }
            String phone = PhoneUtils.normalize(order.getCustomerPhone());
            if (phone.isBlank()) {
                return;
            }
            var membership = membershipRepository.findByBusinessIdAndPhone(business.getId(), phone).orElse(null);
            if (membership == null || !membership.canReceiveMarketing()) {
                return;
            }
            String review = business.getGoogleReviewUrl();
            String reviewOrThanks = (review == null || review.isBlank()) ? "thanks" : review.trim();
            String preview = business.getName() + ": how was your order? Share feedback"
                    + ("thanks".equals(reviewOrThanks) ? "." : (" or leave a review: " + reviewOrThanks));
            messagingService.sendIfConsented(
                    membership,
                    CrmMessagingService.TYPE_FEEDBACK,
                    CrmWhatsAppTemplates.FEEDBACK,
                    List.of(
                            CrmMessagingService.displayName(membership),
                            blank(business.getName(), "Kode"),
                            reviewOrThanks
                    ),
                    preview,
                    true
            );
        } catch (Exception ex) {
            log.warn("CRM feedback message failed for {}: {}", order.getId(), ex.getMessage());
        }
    }

    private static String blank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
