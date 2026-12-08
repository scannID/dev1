package com.scanny.service;

import com.scanny.crm.CrmWhatsAppTemplates;
import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.BusinessType;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Merchant/admin-initiated gifting. Codes are created here and delivered to the diner
 * (WhatsApp when consented; always visible later in customer rewards UI).
 */
@Service
public class CrmGiftService {

    private final MerchantAccessService merchantAccessService;
    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final BusinessRepository businessRepository;
    private final CrmOfferRepository offerRepository;
    private final CrmOfferService offerService;
    private final CrmMessagingService messagingService;

    public CrmGiftService(
            MerchantAccessService merchantAccessService,
            RestaurantCustomerMembershipRepository membershipRepository,
            BusinessRepository businessRepository,
            CrmOfferRepository offerRepository,
            CrmOfferService offerService,
            CrmMessagingService messagingService
    ) {
        this.merchantAccessService = merchantAccessService;
        this.membershipRepository = membershipRepository;
        this.businessRepository = businessRepository;
        this.offerRepository = offerRepository;
        this.offerService = offerService;
        this.messagingService = messagingService;
    }

    @Transactional
    public CrmDtos.SendGiftResponse sendGift(String businessId, CrmDtos.SendGiftRequest request) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        assertRestaurantOffers(businessId);
        RestaurantCustomerMembership membership = membershipRepository.findById(request.membershipId())
                .orElseThrow(() -> new ApiException(404, "Customer was not found."));
        if (!businessId.equals(membership.getBusinessId())) {
            throw new ApiException(404, "Customer was not found.");
        }

        CrmOffer offer = resolveOffer(businessId, request);
        CrmDtos.IssuanceResponse issuance = offerService.issueOfferFresh(offer, membership);

        String businessName = businessRepository.findById(businessId)
                .map(Business::getName)
                .filter(n -> n != null && !n.isBlank())
                .orElse("Kode");
        String name = CrmMessagingService.displayName(membership);
        String expiry = issuance.expiresAt() != null ? issuance.expiresAt().toString() : "soon";
        String preview = businessName + " sent you " + offer.getTitle()
                + ". Code " + issuance.code() + " (expires " + expiry + ").";

        // Unique message type per issuance so repeats are allowed; WhatsApp still requires consent.
        boolean sent = messagingService.sendIfConsented(
                membership,
                "GIFT:" + issuance.id(),
                CrmWhatsAppTemplates.CAMPAIGN,
                List.of(name, businessName, preview),
                preview,
                true
        );

        return new CrmDtos.SendGiftResponse(issuance, sent);
    }

    private void assertRestaurantOffers(String businessId) {
        boolean restaurant = businessRepository.findById(businessId)
                .map(Business::getType)
                .map(type -> type == BusinessType.RESTAURANT)
                .orElse(false);
        if (!restaurant) {
            throw new ApiException(400, "Offers are only available for restaurants.");
        }
    }

    private CrmOffer resolveOffer(String businessId, CrmDtos.SendGiftRequest request) {
        if (request.offerId() != null && !request.offerId().isBlank()) {
            return offerService.requireOfferForBusiness(businessId, request.offerId().trim());
        }
        String title = request.title() != null && !request.title().isBlank()
                ? request.title().trim()
                : "Gift from us";
        String rewardKind = request.rewardKind() != null && !request.rewardKind().isBlank()
                ? request.rewardKind().trim().toUpperCase()
                : "PERCENT_OFF";
        int rewardValue = request.rewardValue() != null ? Math.max(0, request.rewardValue()) : 10;
        int expiryDays = request.expiryDays() != null ? Math.max(1, request.expiryDays()) : 7;

        CrmOffer offer = new CrmOffer();
        offer.setId(UUID.randomUUID().toString());
        offer.setBusinessId(businessId);
        offer.setOfferType(CrmOfferService.TYPE_GIFT);
        offer.setTitle(title);
        offer.setDescription(request.description() != null ? request.description().trim() : "Merchant gift");
        offer.setRewardKind(rewardKind);
        offer.setRewardValue(rewardValue);
        offer.setExpiryDays(expiryDays);
        offer.setActive(true);
        offer.setCreatedAt(Instant.now());
        offer.setUpdatedAt(Instant.now());
        return offerRepository.save(offer);
    }
}
