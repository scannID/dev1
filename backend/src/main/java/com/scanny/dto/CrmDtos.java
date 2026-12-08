package com.scanny.dto;

import com.scanny.entity.CrmCampaign;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.CrmOfferIssuance;
import com.scanny.entity.RestaurantCustomerMembership;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;

public final class CrmDtos {

    private CrmDtos() {
    }

    public record CustomerRow(
            String membershipId,
            String customerId,
            String phone,
            String name,
            int orderCount,
            Instant firstOrderAt,
            Instant lastOrderAt,
            boolean marketingConsent,
            int loyaltyPoints,
            String referralCode
    ) {
        public static CustomerRow from(RestaurantCustomerMembership m) {
            return new CustomerRow(
                    m.getId(),
                    m.getCustomer().getId(),
                    m.getCustomer().getPhoneNormalized(),
                    m.getCustomer().getDisplayName(),
                    m.getOrderCount(),
                    m.getFirstOrderAt(),
                    m.getLastOrderAt(),
                    m.isMarketingConsent(),
                    m.getLoyaltyPointsBalance(),
                    m.getReferralCode()
            );
        }
    }

    public record CustomersListResponse(List<CustomerRow> customers) {
    }

    public record UpsertResult(
            RestaurantCustomerMembership membership,
            boolean created,
            boolean firstOptIn
    ) {
    }

    public record CreateOfferRequest(
            @NotBlank String offerType,
            @NotBlank String title,
            String description,
            @NotBlank String rewardKind,
            @NotNull Integer rewardValue,
            Integer expiryDays
    ) {
    }

    public record OfferResponse(
            String id,
            String businessId,
            String offerType,
            String title,
            String description,
            String rewardKind,
            int rewardValue,
            int expiryDays,
            boolean active,
            Instant createdAt
    ) {
        public static OfferResponse from(CrmOffer offer) {
            return new OfferResponse(
                    offer.getId(),
                    offer.getBusinessId(),
                    offer.getOfferType(),
                    offer.getTitle(),
                    offer.getDescription(),
                    offer.getRewardKind(),
                    offer.getRewardValue(),
                    offer.getExpiryDays(),
                    offer.isActive(),
                    offer.getCreatedAt()
            );
        }
    }

    public record IssuanceResponse(
            String id,
            String offerId,
            String membershipId,
            String code,
            String status,
            Instant expiresAt,
            Instant issuedAt,
            Instant redeemedAt
    ) {
        public static IssuanceResponse from(CrmOfferIssuance issuance) {
            return new IssuanceResponse(
                    issuance.getId(),
                    issuance.getOfferId(),
                    issuance.getMembershipId(),
                    issuance.getCode(),
                    issuance.getStatus(),
                    issuance.getExpiresAt(),
                    issuance.getIssuedAt(),
                    issuance.getRedeemedAt()
            );
        }
    }

    public record RedeemRequest(
            @NotBlank String code,
            String orderId,
            String redeemedBy
    ) {
    }

    /**
     * Merchant optional first-visit freebie. Off by default — only runs when enabled.
     * rewardKind: FREE_DRINK | FREE_BITE | FREE_FOOD
     */
    public record WelcomeSettingsRequest(
            boolean enabled,
            String rewardKind,
            String title,
            String description,
            Integer expiryDays
    ) {
    }

    public record WelcomeSettingsResponse(
            boolean enabled,
            String offerId,
            String rewardKind,
            String title,
            String description,
            int expiryDays
    ) {
    }

    public record DeviceWelcomeRequest(
            @NotBlank String deviceId
    ) {
    }

    public record DeviceWelcomeResponse(
            boolean enabled,
            boolean firstVisit,
            boolean hasOffer,
            String offerId,
            String title,
            String description,
            String rewardKind,
            String code,
            String status,
            Instant expiresAt
    ) {
    }

    /**
     * Merchant-initiated gift to one diner. Prefer {@code offerId} (existing template);
     * otherwise inline title/reward fields create a one-off GIFT offer.
     */
    public record SendGiftRequest(
            @NotBlank String membershipId,
            String offerId,
            String title,
            String description,
            String rewardKind,
            Integer rewardValue,
            Integer expiryDays
    ) {
    }

    public record SendGiftResponse(
            IssuanceResponse issuance,
            boolean whatsappSent
    ) {
    }

    public record CreateCampaignRequest(
            @NotBlank String title,
            String body,
            String segment,
            Instant scheduledAt,
            String offerId
    ) {
    }

    public record CampaignResponse(
            String id,
            String businessId,
            String title,
            String body,
            String segment,
            String status,
            Instant scheduledAt,
            Instant sentAt,
            String offerId,
            long sendCount,
            long deliveredCount
    ) {
        public static CampaignResponse from(CrmCampaign campaign, long sendCount, long deliveredCount) {
            return new CampaignResponse(
                    campaign.getId(),
                    campaign.getBusinessId(),
                    campaign.getTitle(),
                    campaign.getBody(),
                    campaign.getSegment(),
                    campaign.getStatus(),
                    campaign.getScheduledAt(),
                    campaign.getSentAt(),
                    campaign.getOfferId(),
                    sendCount,
                    deliveredCount
            );
        }
    }

    public record AnalyticsResponse(
            long registeredCustomers,
            long returningCustomers,
            long consentedCustomers,
            long inactiveCustomers,
            long offersIssued,
            long offersRedeemed,
            long loyaltyPointsIssued,
            long loyaltyPointsRedeemed,
            long referralConversions,
            long messagesSent
    ) {
    }

    public record FeedbackListItem(
            Long id,
            String orderId,
            short rating,
            String comment,
            Instant createdAt
    ) {
    }

    public record UpdateGoogleReviewUrlRequest(String googleReviewUrl) {
    }

    public record LoyaltyBalanceResponse(
            String membershipId,
            int points,
            String referralCode
    ) {
    }
}
