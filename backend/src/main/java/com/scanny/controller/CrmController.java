package com.scanny.controller;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.OrderFeedback;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.OrderFeedbackRepository;
import com.scanny.security.MerchantAccessService;
import com.scanny.service.CrmAnalyticsService;
import com.scanny.service.CrmCampaignService;
import com.scanny.service.CrmGiftService;
import com.scanny.service.CrmLoyaltyService;
import com.scanny.service.CrmOfferService;
import com.scanny.service.CrmWelcomeService;
import com.scanny.service.RestaurantCustomerService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/businesses/{businessId}/crm")
public class CrmController {

    private final RestaurantCustomerService restaurantCustomerService;
    private final CrmOfferService offerService;
    private final CrmCampaignService campaignService;
    private final CrmAnalyticsService analyticsService;
    private final CrmLoyaltyService loyaltyService;
    private final CrmGiftService giftService;
    private final CrmWelcomeService welcomeService;
    private final OrderFeedbackRepository feedbackRepository;
    private final MerchantAccessService merchantAccessService;
    private final BusinessRepository businessRepository;

    public CrmController(
            RestaurantCustomerService restaurantCustomerService,
            CrmOfferService offerService,
            CrmCampaignService campaignService,
            CrmAnalyticsService analyticsService,
            CrmLoyaltyService loyaltyService,
            CrmGiftService giftService,
            CrmWelcomeService welcomeService,
            OrderFeedbackRepository feedbackRepository,
            MerchantAccessService merchantAccessService,
            BusinessRepository businessRepository
    ) {
        this.restaurantCustomerService = restaurantCustomerService;
        this.offerService = offerService;
        this.campaignService = campaignService;
        this.analyticsService = analyticsService;
        this.loyaltyService = loyaltyService;
        this.giftService = giftService;
        this.welcomeService = welcomeService;
        this.feedbackRepository = feedbackRepository;
        this.merchantAccessService = merchantAccessService;
        this.businessRepository = businessRepository;
    }

    @GetMapping("/welcome")
    public CrmDtos.WelcomeSettingsResponse getWelcome(@PathVariable String businessId) {
        return welcomeService.getSettings(businessId);
    }

    @PutMapping("/welcome")
    public CrmDtos.WelcomeSettingsResponse saveWelcome(
            @PathVariable String businessId,
            @Valid @RequestBody CrmDtos.WelcomeSettingsRequest request
    ) {
        return welcomeService.saveSettings(businessId, request);
    }

    @GetMapping("/customers")
    public CrmDtos.CustomersListResponse customers(@PathVariable String businessId) {
        return restaurantCustomerService.listForBusiness(businessId);
    }

    @GetMapping("/analytics")
    public CrmDtos.AnalyticsResponse analytics(@PathVariable String businessId) {
        return analyticsService.analytics(businessId);
    }

    @GetMapping("/feedback")
    public Map<String, List<CrmDtos.FeedbackListItem>> feedback(@PathVariable String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        List<CrmDtos.FeedbackListItem> items = feedbackRepository
                .findByBusiness_IdOrderByCreatedAtDesc(businessId)
                .stream()
                .map(this::toFeedbackItem)
                .toList();
        return Map.of("feedback", items);
    }

    @GetMapping("/offers")
    public Map<String, List<CrmDtos.OfferResponse>> offers(@PathVariable String businessId) {
        return Map.of("offers", offerService.listOffers(businessId));
    }

    @PostMapping("/offers")
    public Map<String, CrmDtos.OfferResponse> createOffer(
            @PathVariable String businessId,
            @Valid @RequestBody CrmDtos.CreateOfferRequest request
    ) {
        return Map.of("offer", offerService.createOffer(businessId, request));
    }

    @PostMapping("/offers/redeem")
    public Map<String, CrmDtos.IssuanceResponse> redeem(
            @PathVariable String businessId,
            @Valid @RequestBody CrmDtos.RedeemRequest request
    ) {
        return Map.of("issuance", offerService.redeem(businessId, request));
    }

    /** Merchant sends a gift code to one diner; customer UI only receives/displays it. */
    @PostMapping("/gifts/send")
    public CrmDtos.SendGiftResponse sendGift(
            @PathVariable String businessId,
            @Valid @RequestBody CrmDtos.SendGiftRequest request
    ) {
        return giftService.sendGift(businessId, request);
    }

    @GetMapping("/offers/codes/{code}")
    public Map<String, CrmDtos.IssuanceResponse> lookupCode(
            @PathVariable String businessId,
            @PathVariable String code
    ) {
        return Map.of("issuance", offerService.lookupCode(businessId, code));
    }

    @GetMapping("/campaigns")
    public Map<String, List<CrmDtos.CampaignResponse>> campaigns(@PathVariable String businessId) {
        return Map.of("campaigns", campaignService.list(businessId));
    }

    @PostMapping("/campaigns")
    public Map<String, CrmDtos.CampaignResponse> createCampaign(
            @PathVariable String businessId,
            @Valid @RequestBody CrmDtos.CreateCampaignRequest request
    ) {
        return Map.of("campaign", campaignService.create(businessId, request));
    }

    @PostMapping("/campaigns/{campaignId}/send")
    public Map<String, CrmDtos.CampaignResponse> sendCampaign(
            @PathVariable String businessId,
            @PathVariable String campaignId
    ) {
        return Map.of("campaign", campaignService.sendNow(businessId, campaignId));
    }

    @GetMapping("/loyalty")
    public CrmDtos.LoyaltyBalanceResponse loyalty(
            @PathVariable String businessId,
            @RequestParam String phone
    ) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        return loyaltyService.balanceForPhone(businessId, phone);
    }

    @PutMapping("/google-review-url")
    public Map<String, String> updateGoogleReviewUrl(
            @PathVariable String businessId,
            @RequestBody CrmDtos.UpdateGoogleReviewUrlRequest request
    ) {
        Business business = merchantAccessService.requireOwnedBusiness(businessId);
        business.setGoogleReviewUrl(request.googleReviewUrl() != null ? request.googleReviewUrl().trim() : "");
        businessRepository.save(business);
        return Map.of("googleReviewUrl", business.getGoogleReviewUrl());
    }

    private CrmDtos.FeedbackListItem toFeedbackItem(OrderFeedback feedback) {
        return new CrmDtos.FeedbackListItem(
                feedback.getId(),
                feedback.getOrderId(),
                feedback.getRating(),
                feedback.getComment(),
                feedback.getCreatedAt()
        );
    }
}
