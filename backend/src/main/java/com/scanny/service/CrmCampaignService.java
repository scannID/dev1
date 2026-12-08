package com.scanny.service;

import com.scanny.crm.CrmWhatsAppTemplates;
import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmCampaign;
import com.scanny.entity.CrmCampaignSend;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.exception.ApiException;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmCampaignRepository;
import com.scanny.repository.CrmCampaignSendRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmCampaignService {

    private final CrmCampaignRepository campaignRepository;
    private final CrmCampaignSendRepository sendRepository;
    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final CrmOfferRepository offerRepository;
    private final BusinessRepository businessRepository;
    private final MerchantAccessService merchantAccessService;
    private final CrmMessagingService messagingService;
    private final CrmOfferService offerService;

    public CrmCampaignService(
            CrmCampaignRepository campaignRepository,
            CrmCampaignSendRepository sendRepository,
            RestaurantCustomerMembershipRepository membershipRepository,
            CrmOfferRepository offerRepository,
            BusinessRepository businessRepository,
            MerchantAccessService merchantAccessService,
            CrmMessagingService messagingService,
            CrmOfferService offerService
    ) {
        this.campaignRepository = campaignRepository;
        this.sendRepository = sendRepository;
        this.membershipRepository = membershipRepository;
        this.offerRepository = offerRepository;
        this.businessRepository = businessRepository;
        this.merchantAccessService = merchantAccessService;
        this.messagingService = messagingService;
        this.offerService = offerService;
    }

    @Transactional
    public CrmDtos.CampaignResponse create(String businessId, CrmDtos.CreateCampaignRequest request) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        CrmCampaign campaign = new CrmCampaign();
        campaign.setId(UUID.randomUUID().toString());
        campaign.setBusinessId(businessId);
        campaign.setTitle(request.title().trim());
        campaign.setBody(request.body() != null ? request.body().trim() : "");
        campaign.setSegment(request.segment() != null ? request.segment().trim().toUpperCase() : "CONSENTED");
        campaign.setOfferId(request.offerId());
        campaign.setScheduledAt(request.scheduledAt());
        campaign.setStatus(request.scheduledAt() != null ? "SCHEDULED" : "DRAFT");
        campaign.setCreatedAt(Instant.now());
        campaign.setUpdatedAt(Instant.now());
        campaign = campaignRepository.save(campaign);
        return CrmDtos.CampaignResponse.from(campaign, 0, 0);
    }

    @Transactional(readOnly = true)
    public List<CrmDtos.CampaignResponse> list(String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        return campaignRepository.findByBusinessIdOrderByCreatedAtDesc(businessId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CrmDtos.CampaignResponse sendNow(String businessId, String campaignId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        CrmCampaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new ApiException(404, "Campaign was not found."));
        if (!campaign.getBusinessId().equals(businessId)) {
            throw new ApiException(404, "Campaign was not found.");
        }
        dispatch(campaign);
        return toResponse(campaign);
    }

    @Transactional
    public int sendDueScheduled() {
        List<CrmCampaign> due = campaignRepository.findByStatusAndScheduledAtLessThanEqual(
                "SCHEDULED", Instant.now()
        );
        for (CrmCampaign campaign : due) {
            dispatch(campaign);
        }
        return due.size();
    }

    private void dispatch(CrmCampaign campaign) {
        List<RestaurantCustomerMembership> audience = resolveAudience(campaign);
        CrmOffer linkedOffer = null;
        if (campaign.getOfferId() != null && !campaign.getOfferId().isBlank()) {
            linkedOffer = offerRepository.findById(campaign.getOfferId()).orElse(null);
        }
        String businessName = businessRepository.findById(campaign.getBusinessId())
                .map(Business::getName)
                .filter(n -> n != null && !n.isBlank())
                .orElse("Kode");
        for (RestaurantCustomerMembership membership : audience) {
            if (sendRepository.existsByCampaignIdAndMembershipId(campaign.getId(), membership.getId())) {
                continue;
            }
            String body = campaign.getBody() != null ? campaign.getBody() : "";
            if (linkedOffer != null) {
                var issuance = offerService.issueOffer(linkedOffer, membership);
                body = body + " Code: " + issuance.code();
            }
            boolean ok = messagingService.sendIfConsented(
                    membership,
                    CrmMessagingService.TYPE_CAMPAIGN + ":" + campaign.getId(),
                    CrmWhatsAppTemplates.CAMPAIGN,
                    List.of(
                            CrmMessagingService.displayName(membership),
                            businessName,
                            body.isBlank() ? campaign.getTitle() : body
                    ),
                    body.isBlank() ? campaign.getTitle() : body,
                    true
            );
            CrmCampaignSend send = new CrmCampaignSend();
            send.setCampaignId(campaign.getId());
            send.setMembershipId(membership.getId());
            send.setStatus(ok ? "SENT" : "SKIPPED");
            send.setCreatedAt(Instant.now());
            sendRepository.save(send);
        }
        campaign.setStatus("SENT");
        campaign.setSentAt(Instant.now());
        campaign.setUpdatedAt(Instant.now());
        campaignRepository.save(campaign);
    }

    private List<RestaurantCustomerMembership> resolveAudience(CrmCampaign campaign) {
        String segment = campaign.getSegment() != null ? campaign.getSegment() : "CONSENTED";
        return switch (segment) {
            case "INACTIVE" -> membershipRepository.findInactiveConsented(
                    campaign.getBusinessId(), Instant.now().minus(7, ChronoUnit.DAYS)
            );
            case "RETURNING" -> membershipRepository.findByBusinessIdAndMarketingConsentTrueAndUnsubscribedAtIsNull(
                    campaign.getBusinessId()
            ).stream().filter(m -> m.getOrderCount() >= 2).toList();
            default -> new ArrayList<>(
                    membershipRepository.findByBusinessIdAndMarketingConsentTrueAndUnsubscribedAtIsNull(
                            campaign.getBusinessId()
                    )
            );
        };
    }

    private CrmDtos.CampaignResponse toResponse(CrmCampaign campaign) {
        long total = sendRepository.findByCampaignId(campaign.getId()).size();
        long delivered = sendRepository.countByCampaignIdAndStatus(campaign.getId(), "SENT");
        return CrmDtos.CampaignResponse.from(campaign, total, delivered);
    }
}
