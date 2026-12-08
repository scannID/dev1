package com.scanny.service;

import com.scanny.dto.CrmDtos;
import com.scanny.repository.CrmLoyaltyLedgerRepository;
import com.scanny.repository.CrmMessageLogRepository;
import com.scanny.repository.CrmOfferIssuanceRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmAnalyticsService {

    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final CrmOfferIssuanceRepository issuanceRepository;
    private final CrmLoyaltyLedgerRepository loyaltyLedgerRepository;
    private final CrmMessageLogRepository messageLogRepository;
    private final MerchantAccessService merchantAccessService;
    private final int inactiveDays;

    public CrmAnalyticsService(
            RestaurantCustomerMembershipRepository membershipRepository,
            CrmOfferIssuanceRepository issuanceRepository,
            CrmLoyaltyLedgerRepository loyaltyLedgerRepository,
            CrmMessageLogRepository messageLogRepository,
            MerchantAccessService merchantAccessService,
            @Value("${scanny.crm.winback.inactive-days:7}") int inactiveDays
    ) {
        this.membershipRepository = membershipRepository;
        this.issuanceRepository = issuanceRepository;
        this.loyaltyLedgerRepository = loyaltyLedgerRepository;
        this.messageLogRepository = messageLogRepository;
        this.merchantAccessService = merchantAccessService;
        this.inactiveDays = Math.max(1, inactiveDays);
    }

    @Transactional(readOnly = true)
    public CrmDtos.AnalyticsResponse analytics(String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        Instant cutoff = Instant.now().minus(inactiveDays, ChronoUnit.DAYS);
        long registered = membershipRepository.countByBusinessId(businessId);
        long returning = membershipRepository.countByBusinessIdAndOrderCountGreaterThanEqual(businessId, 2);
        long consented = membershipRepository.countByBusinessIdAndMarketingConsentTrueAndUnsubscribedAtIsNull(businessId);
        long inactive = membershipRepository.countByBusinessIdAndLastOrderAtBefore(businessId, cutoff);
        long issued = issuanceRepository.countByBusinessIdAndStatus(businessId, "ISSUED")
                + issuanceRepository.countByBusinessIdAndStatus(businessId, "REDEEMED")
                + issuanceRepository.countByBusinessIdAndStatus(businessId, "EXPIRED");
        long redeemed = issuanceRepository.countByBusinessIdAndStatus(businessId, "REDEEMED");
        long pointsIssued = loyaltyLedgerRepository.sumIssuedPoints(businessId);
        long pointsRedeemed = loyaltyLedgerRepository.sumRedeemedPoints(businessId);
        long referrals = membershipRepository.countByBusinessIdAndReferredByMembershipIdIsNotNull(businessId);
        long messagesSent = messageLogRepository.countByBusinessIdAndStatus(businessId, "SENT");
        return new CrmDtos.AnalyticsResponse(
                registered,
                returning,
                consented,
                inactive,
                issued,
                redeemed,
                pointsIssued,
                pointsRedeemed,
                referrals,
                messagesSent
        );
    }
}
