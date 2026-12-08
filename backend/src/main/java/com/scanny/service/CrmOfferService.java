package com.scanny.service;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.CrmOfferIssuance;
import com.scanny.entity.CrmOfferRedemption;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.BusinessType;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferIssuanceRepository;
import com.scanny.repository.CrmOfferRedemptionRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.security.MerchantAccessService;
import com.scanny.util.CodeUtils;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmOfferService {

    public static final String TYPE_WELCOME = "WELCOME";
    public static final String TYPE_WINBACK = "WINBACK";
    public static final String TYPE_LOYALTY = "LOYALTY";
    public static final String TYPE_CAMPAIGN = "CAMPAIGN";
    public static final String TYPE_GIFT = "GIFT";

    private final CrmOfferRepository offerRepository;
    private final CrmOfferIssuanceRepository issuanceRepository;
    private final CrmOfferRedemptionRepository redemptionRepository;
    private final MerchantAccessService merchantAccessService;
    private final BusinessRepository businessRepository;

    public CrmOfferService(
            CrmOfferRepository offerRepository,
            CrmOfferIssuanceRepository issuanceRepository,
            CrmOfferRedemptionRepository redemptionRepository,
            MerchantAccessService merchantAccessService,
            BusinessRepository businessRepository
    ) {
        this.offerRepository = offerRepository;
        this.issuanceRepository = issuanceRepository;
        this.redemptionRepository = redemptionRepository;
        this.merchantAccessService = merchantAccessService;
        this.businessRepository = businessRepository;
    }

    @Transactional
    public CrmDtos.OfferResponse createOffer(String businessId, CrmDtos.CreateOfferRequest request) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        assertRestaurantOffers(businessId);
        CrmOffer offer = new CrmOffer();
        offer.setId(UUID.randomUUID().toString());
        offer.setBusinessId(businessId);
        offer.setOfferType(request.offerType().trim().toUpperCase());
        offer.setTitle(request.title().trim());
        offer.setDescription(request.description() != null ? request.description().trim() : "");
        offer.setRewardKind(request.rewardKind().trim().toUpperCase());
        offer.setRewardValue(request.rewardValue() != null ? request.rewardValue() : 0);
        offer.setExpiryDays(request.expiryDays() != null ? Math.max(1, request.expiryDays()) : 7);
        offer.setActive(true);
        offer.setCreatedAt(Instant.now());
        offer.setUpdatedAt(Instant.now());
        return CrmDtos.OfferResponse.from(offerRepository.save(offer));
    }

    @Transactional(readOnly = true)
    public List<CrmDtos.OfferResponse> listOffers(String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        assertRestaurantOffers(businessId);
        return offerRepository.findByBusinessIdOrderByCreatedAtDesc(businessId).stream()
                .map(CrmDtos.OfferResponse::from)
                .toList();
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

    @Transactional
    public CrmOffer ensureDefaultWelcomeOffer(String businessId) {
        return offerRepository.findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                businessId, TYPE_WELCOME
        ).orElseGet(() -> {
            CrmOffer offer = new CrmOffer();
            offer.setId(UUID.randomUUID().toString());
            offer.setBusinessId(businessId);
            offer.setOfferType(TYPE_WELCOME);
            offer.setTitle("Welcome offer");
            offer.setDescription("Thanks for joining — enjoy a welcome reward on us.");
            offer.setRewardKind("PERCENT_OFF");
            offer.setRewardValue(10);
            offer.setExpiryDays(7);
            offer.setActive(true);
            offer.setCreatedAt(Instant.now());
            offer.setUpdatedAt(Instant.now());
            return offerRepository.save(offer);
        });
    }

    @Transactional
    public CrmOffer ensureDefaultWinbackOffer(String businessId) {
        return offerRepository.findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                businessId, TYPE_WINBACK
        ).orElseGet(() -> {
            CrmOffer offer = new CrmOffer();
            offer.setId(UUID.randomUUID().toString());
            offer.setBusinessId(businessId);
            offer.setOfferType(TYPE_WINBACK);
            offer.setTitle("We miss you");
            offer.setDescription("Come back and redeem this offer.");
            offer.setRewardKind("PERCENT_OFF");
            offer.setRewardValue(15);
            offer.setExpiryDays(7);
            offer.setActive(true);
            offer.setCreatedAt(Instant.now());
            offer.setUpdatedAt(Instant.now());
            return offerRepository.save(offer);
        });
    }

    @Transactional
    public CrmDtos.IssuanceResponse issueOffer(CrmOffer offer, RestaurantCustomerMembership membership) {
        // Template offers (welcome/loyalty) stay one-active-code per membership+offer.
        // Merchant gifts always mint a fresh code via {@link #issueOfferFresh}.
        if (issuanceRepository.existsByMembershipIdAndOfferIdAndStatusIn(
                membership.getId(), offer.getId(), List.of("ISSUED", "REDEEMED")
        )) {
            return issuanceRepository.findByMembershipIdOrderByIssuedAtDesc(membership.getId()).stream()
                    .filter(i -> i.getOfferId().equals(offer.getId()))
                    .findFirst()
                    .map(CrmDtos.IssuanceResponse::from)
                    .orElseThrow();
        }
        return issueOfferFresh(offer, membership);
    }

    /** Always creates a new redeemable code (used for merchant-sent gifts). */
    @Transactional
    public CrmDtos.IssuanceResponse issueOfferFresh(CrmOffer offer, RestaurantCustomerMembership membership) {
        return issueOfferFresh(offer, membership.getId(), null, membership.getBusinessId());
    }

    /** Device-bound welcome issuance (no phone / membership required). */
    @Transactional
    public CrmDtos.IssuanceResponse issueOfferForDevice(CrmOffer offer, String businessId, String deviceId) {
        String normalizedDevice = deviceId == null ? "" : deviceId.trim();
        if (normalizedDevice.isBlank()) {
            throw new ApiException(400, "Device id is required.");
        }
        if (issuanceRepository.existsByBusinessIdAndDeviceIdAndOfferIdAndStatusIn(
                businessId, normalizedDevice, offer.getId(), List.of("ISSUED", "REDEEMED")
        )) {
            return issuanceRepository
                    .findFirstByBusinessIdAndDeviceIdAndOfferIdOrderByIssuedAtDesc(
                            businessId, normalizedDevice, offer.getId()
                    )
                    .map(CrmDtos.IssuanceResponse::from)
                    .orElseThrow();
        }
        return issueOfferFresh(offer, null, normalizedDevice, businessId);
    }

    @Transactional
    public CrmDtos.IssuanceResponse issueOfferFresh(
            CrmOffer offer,
            String membershipId,
            String deviceId,
            String businessId
    ) {
        CrmOfferIssuance issuance = new CrmOfferIssuance();
        issuance.setId(UUID.randomUUID().toString());
        issuance.setOfferId(offer.getId());
        issuance.setMembershipId(membershipId);
        issuance.setDeviceId(deviceId);
        issuance.setBusinessId(businessId);
        issuance.setCode(("OFF" + CodeUtils.randomToken(8)).toUpperCase());
        issuance.setStatus("ISSUED");
        issuance.setIssuedAt(Instant.now());
        issuance.setExpiresAt(Instant.now().plus(Math.max(1, offer.getExpiryDays()), ChronoUnit.DAYS));
        return CrmDtos.IssuanceResponse.from(issuanceRepository.save(issuance));
    }

    @Transactional(readOnly = true)
    public CrmOffer requireOfferForBusiness(String businessId, String offerId) {
        CrmOffer offer = offerRepository.findById(offerId)
                .orElseThrow(() -> new ApiException(404, "Offer was not found."));
        if (!offer.getBusinessId().equals(businessId) || !offer.isActive()) {
            throw new ApiException(404, "Offer was not found.");
        }
        return offer;
    }

    @Transactional
    public CrmDtos.IssuanceResponse redeem(String businessId, CrmDtos.RedeemRequest request) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        CrmOfferIssuance issuance = issuanceRepository.findByCode(request.code().trim().toUpperCase())
                .orElseThrow(() -> new ApiException(404, "Offer code was not found."));
        if (!issuance.getBusinessId().equals(businessId)) {
            throw new ApiException(404, "Offer code was not found.");
        }
        if ("REDEEMED".equals(issuance.getStatus()) || redemptionRepository.existsByIssuanceId(issuance.getId())) {
            throw new ApiException(409, "Offer code already redeemed.");
        }
        if (issuance.getExpiresAt().isBefore(Instant.now())) {
            issuance.setStatus("EXPIRED");
            issuanceRepository.save(issuance);
            throw new ApiException(400, "Offer code has expired.");
        }
        if (!"ISSUED".equals(issuance.getStatus())) {
            throw new ApiException(400, "Offer code is not redeemable.");
        }
        Instant now = Instant.now();
        issuance.setStatus("REDEEMED");
        issuance.setRedeemedAt(now);
        issuanceRepository.save(issuance);

        CrmOfferRedemption redemption = new CrmOfferRedemption();
        redemption.setIssuanceId(issuance.getId());
        redemption.setOrderId(request.orderId() != null && !request.orderId().isBlank()
                ? request.orderId().trim()
                : "WALKIN");
        redemption.setRedeemedAt(now);
        redemption.setRedeemedBy(request.redeemedBy() != null ? request.redeemedBy() : "");
        redemptionRepository.save(redemption);
        return CrmDtos.IssuanceResponse.from(issuance);
    }

    @Transactional(readOnly = true)
    public CrmDtos.IssuanceResponse lookupCode(String businessId, String code) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        CrmOfferIssuance issuance = issuanceRepository.findByCode(code.trim().toUpperCase())
                .orElseThrow(() -> new ApiException(404, "Offer code was not found."));
        if (!issuance.getBusinessId().equals(businessId)) {
            throw new ApiException(404, "Offer code was not found.");
        }
        return CrmDtos.IssuanceResponse.from(issuance);
    }

    @Transactional(readOnly = true)
    public List<CrmOfferIssuance> unusedIssuedForMembership(String membershipId) {
        return issuanceRepository.findByMembershipIdOrderByIssuedAtDesc(membershipId).stream()
                .filter(i -> "ISSUED".equals(i.getStatus()) && i.getExpiresAt().isAfter(Instant.now()))
                .toList();
    }
}
