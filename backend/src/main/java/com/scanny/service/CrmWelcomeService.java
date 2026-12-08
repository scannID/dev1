package com.scanny.service;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.CrmOfferIssuance;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.BusinessType;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferIssuanceRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Optional first-visit freebie for <b>restaurants only</b>.
 * Merchants opt in; diners are identified by device id only.
 */
@Service
public class CrmWelcomeService {

    public static final String KIND_FREE_DRINK = "FREE_DRINK";
    public static final String KIND_FREE_BITE = "FREE_BITE";
    public static final String KIND_FREE_FOOD = "FREE_FOOD";

    private static final Set<String> ALLOWED_KINDS = Set.of(
            KIND_FREE_DRINK, KIND_FREE_BITE, KIND_FREE_FOOD
    );

    private final CrmOfferRepository offerRepository;
    private final CrmOfferIssuanceRepository issuanceRepository;
    private final CrmOfferService offerService;
    private final MerchantAccessService merchantAccessService;
    private final BusinessRepository businessRepository;

    public CrmWelcomeService(
            CrmOfferRepository offerRepository,
            CrmOfferIssuanceRepository issuanceRepository,
            CrmOfferService offerService,
            MerchantAccessService merchantAccessService,
            BusinessRepository businessRepository
    ) {
        this.offerRepository = offerRepository;
        this.issuanceRepository = issuanceRepository;
        this.offerService = offerService;
        this.merchantAccessService = merchantAccessService;
        this.businessRepository = businessRepository;
    }

    @Transactional(readOnly = true)
    public CrmDtos.WelcomeSettingsResponse getSettings(String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        assertRestaurantOffers(businessId);
        return offerRepository
                .findFirstByBusinessIdAndOfferTypeOrderByUpdatedAtDesc(businessId, CrmOfferService.TYPE_WELCOME)
                .map(this::toSettings)
                .orElseGet(() -> new CrmDtos.WelcomeSettingsResponse(
                        false, null, KIND_FREE_DRINK, defaultTitle(KIND_FREE_DRINK),
                        defaultDescription(KIND_FREE_DRINK), 7
                ));
    }

    @Transactional
    public CrmDtos.WelcomeSettingsResponse saveSettings(String businessId, CrmDtos.WelcomeSettingsRequest request) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        assertRestaurantOffers(businessId);
        String kind = normalizeKind(request.rewardKind());
        String title = request.title() != null && !request.title().isBlank()
                ? request.title().trim()
                : defaultTitle(kind);
        String description = request.description() != null && !request.description().isBlank()
                ? request.description().trim()
                : defaultDescription(kind);
        int expiryDays = request.expiryDays() != null ? Math.max(1, request.expiryDays()) : 7;

        // Only one welcome template should be active; deactivate siblings.
        List<CrmOffer> existing = offerRepository.findByBusinessIdAndOfferType(
                businessId, CrmOfferService.TYPE_WELCOME
        );
        CrmOffer offer = existing.stream().findFirst().orElseGet(() -> {
            CrmOffer created = new CrmOffer();
            created.setId(UUID.randomUUID().toString());
            created.setBusinessId(businessId);
            created.setOfferType(CrmOfferService.TYPE_WELCOME);
            created.setCreatedAt(Instant.now());
            return created;
        });

        for (CrmOffer sibling : existing) {
            if (!sibling.getId().equals(offer.getId())) {
                sibling.setActive(false);
                sibling.setUpdatedAt(Instant.now());
                offerRepository.save(sibling);
            }
        }

        offer.setTitle(title);
        offer.setDescription(description);
        offer.setRewardKind(kind);
        offer.setRewardValue(0);
        offer.setExpiryDays(expiryDays);
        offer.setActive(request.enabled());
        offer.setUpdatedAt(Instant.now());
        return toSettings(offerRepository.save(offer));
    }

    /**
     * Public path: if merchant enabled a welcome freebie and this device has never claimed it,
     * mint a code bound to the device. Returning devices see existing status or nothing new.
     */
    @Transactional
    public CrmDtos.DeviceWelcomeResponse resolveForDevice(String businessId, String deviceId) {
        if (!isRestaurantBusiness(businessId)) {
            return disabledResponse();
        }
        String normalizedDevice = requireDeviceId(deviceId);
        CrmOffer welcome = offerRepository
                .findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                        businessId, CrmOfferService.TYPE_WELCOME
                )
                .orElse(null);

        if (welcome == null) {
            return disabledResponse();
        }

        var existing = issuanceRepository.findFirstByBusinessIdAndDeviceIdAndOfferIdOrderByIssuedAtDesc(
                businessId, normalizedDevice, welcome.getId()
        );

        if (existing.isPresent()) {
            CrmOfferIssuance issuance = existing.get();
            boolean open = "ISSUED".equals(issuance.getStatus())
                    && issuance.getExpiresAt().isAfter(Instant.now());
            return new CrmDtos.DeviceWelcomeResponse(
                    true,
                    false,
                    open,
                    welcome.getId(),
                    welcome.getTitle(),
                    welcome.getDescription(),
                    welcome.getRewardKind(),
                    open ? issuance.getCode() : issuance.getCode(),
                    issuance.getStatus(),
                    issuance.getExpiresAt()
            );
        }

        CrmDtos.IssuanceResponse issued = offerService.issueOfferForDevice(
                welcome, businessId, normalizedDevice
        );
        return new CrmDtos.DeviceWelcomeResponse(
                true,
                true,
                true,
                welcome.getId(),
                welcome.getTitle(),
                welcome.getDescription(),
                welcome.getRewardKind(),
                issued.code(),
                issued.status(),
                issued.expiresAt()
        );
    }

    @Transactional(readOnly = true)
    public CrmDtos.DeviceWelcomeResponse peekForDevice(String businessId, String deviceId) {
        if (!isRestaurantBusiness(businessId)) {
            return disabledResponse();
        }
        String normalizedDevice = requireDeviceId(deviceId);
        CrmOffer welcome = offerRepository
                .findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                        businessId, CrmOfferService.TYPE_WELCOME
                )
                .orElse(null);
        if (welcome == null) {
            return disabledResponse();
        }
        return issuanceRepository
                .findFirstByBusinessIdAndDeviceIdAndOfferIdOrderByIssuedAtDesc(
                        businessId, normalizedDevice, welcome.getId()
                )
                .map(issuance -> {
                    boolean open = "ISSUED".equals(issuance.getStatus())
                            && issuance.getExpiresAt().isAfter(Instant.now());
                    return new CrmDtos.DeviceWelcomeResponse(
                            true,
                            false,
                            open,
                            welcome.getId(),
                            welcome.getTitle(),
                            welcome.getDescription(),
                            welcome.getRewardKind(),
                            issuance.getCode(),
                            issuance.getStatus(),
                            issuance.getExpiresAt()
                    );
                })
                .orElseGet(() -> new CrmDtos.DeviceWelcomeResponse(
                        true,
                        true,
                        false,
                        welcome.getId(),
                        welcome.getTitle(),
                        welcome.getDescription(),
                        welcome.getRewardKind(),
                        null,
                        null,
                        null
                ));
    }

    private CrmDtos.WelcomeSettingsResponse toSettings(CrmOffer offer) {
        return new CrmDtos.WelcomeSettingsResponse(
                offer.isActive(),
                offer.getId(),
                offer.getRewardKind(),
                offer.getTitle(),
                offer.getDescription(),
                offer.getExpiryDays()
        );
    }

    private void assertRestaurantOffers(String businessId) {
        if (!isRestaurantBusiness(businessId)) {
            throw new ApiException(400, "Offers are only available for restaurants.");
        }
    }

    private boolean isRestaurantBusiness(String businessId) {
        return businessRepository.findById(businessId)
                .map(Business::getType)
                .map(type -> type == BusinessType.RESTAURANT)
                .orElse(false);
    }

    private static CrmDtos.DeviceWelcomeResponse disabledResponse() {
        return new CrmDtos.DeviceWelcomeResponse(
                false, false, false, null, null, null, null, null, null, null
        );
    }

    private static String requireDeviceId(String deviceId) {
        if (deviceId == null || deviceId.isBlank()) {
            throw new ApiException(400, "Device id is required.");
        }
        return deviceId.trim();
    }

    private static String normalizeKind(String raw) {
        String kind = raw == null || raw.isBlank() ? KIND_FREE_DRINK : raw.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_KINDS.contains(kind)) {
            throw new ApiException(400, "Choose a free drink, bite, or food welcome gift.");
        }
        return kind;
    }

    private static String defaultTitle(String kind) {
        return switch (kind) {
            case KIND_FREE_BITE -> "Free bite on us";
            case KIND_FREE_FOOD -> "Free food on us";
            default -> "Free drink on us";
        };
    }

    private static String defaultDescription(String kind) {
        return switch (kind) {
            case KIND_FREE_BITE -> "First visit — show this to staff for a free bite.";
            case KIND_FREE_FOOD -> "First visit — show this to staff for a free food item.";
            default -> "First visit — show this to staff for a free drink.";
        };
    }
}
