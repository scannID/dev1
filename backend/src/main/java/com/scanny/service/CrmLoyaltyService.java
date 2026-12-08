package com.scanny.service;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.CrmLoyaltyLedgerEntry;
import com.scanny.entity.Order;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.CrmLoyaltyLedgerRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.util.PhoneUtils;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmLoyaltyService {

    public static final String REASON_ORDER_EARN = "ORDER_EARN";
    public static final String REASON_REWARD_REDEEM = "REWARD_REDEEM";
    public static final String REASON_REFERRAL_BONUS = "REFERRAL_BONUS";

    private final CrmLoyaltyLedgerRepository ledgerRepository;
    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final int pointsPerThousandUgx;

    public CrmLoyaltyService(
            CrmLoyaltyLedgerRepository ledgerRepository,
            RestaurantCustomerMembershipRepository membershipRepository,
            @Value("${scanny.crm.loyalty.points-per-1000-ugx:10}") int pointsPerThousandUgx,
            @Value("${scanny.crm.loyalty.reward-threshold:100}") int ignoredRewardThreshold
    ) {
        this.ledgerRepository = ledgerRepository;
        this.membershipRepository = membershipRepository;
        this.pointsPerThousandUgx = Math.max(1, pointsPerThousandUgx);
        // reward-threshold kept in config for merchant UI / rewards display; gifts are merchant-sent.
    }

    @Transactional
    public void awardPointsForPaidOrder(Order order) {
        String phone = PhoneUtils.normalize(order.getCustomerPhone());
        if (phone.isBlank() || order.getBusiness() == null) {
            return;
        }
        var membershipOpt = membershipRepository.findByBusinessIdAndPhone(order.getBusiness().getId(), phone);
        if (membershipOpt.isEmpty()) {
            return;
        }
        RestaurantCustomerMembership membership = membershipOpt.get();
        if (ledgerRepository.existsByMembershipIdAndOrderIdAndReason(
                membership.getId(), order.getId(), REASON_ORDER_EARN
        )) {
            return;
        }
        int points = Math.max(1, (order.getSubtotal() / 1000) * pointsPerThousandUgx);
        applyDelta(membership, order.getId(), points, REASON_ORDER_EARN);

        if (membership.getReferredByMembershipId() != null
                && !ledgerRepository.existsByMembershipIdAndOrderIdAndReason(
                membership.getReferredByMembershipId(), order.getId(), REASON_REFERRAL_BONUS
        )) {
            membershipRepository.findById(membership.getReferredByMembershipId()).ifPresent(referrer ->
                    applyDelta(referrer, order.getId(), Math.max(5, points / 2), REASON_REFERRAL_BONUS)
            );
        }
    }

    private void applyDelta(RestaurantCustomerMembership membership, String orderId, int delta, String reason) {
        CrmLoyaltyLedgerEntry entry = new CrmLoyaltyLedgerEntry();
        entry.setMembershipId(membership.getId());
        entry.setBusinessId(membership.getBusinessId());
        entry.setOrderId(orderId);
        entry.setDeltaPoints(delta);
        entry.setReason(reason);
        entry.setCreatedAt(Instant.now());
        ledgerRepository.save(entry);
        membership.setLoyaltyPointsBalance(membership.getLoyaltyPointsBalance() + delta);
        membership.setUpdatedAt(Instant.now());
        membershipRepository.save(membership);
    }

    @Transactional(readOnly = true)
    public CrmDtos.LoyaltyBalanceResponse balanceForPhone(String businessId, String phone) {
        String normalized = PhoneUtils.normalize(phone);
        return membershipRepository.findByBusinessIdAndPhone(businessId, normalized)
                .map(m -> new CrmDtos.LoyaltyBalanceResponse(m.getId(), m.getLoyaltyPointsBalance(), m.getReferralCode()))
                .orElse(new CrmDtos.LoyaltyBalanceResponse(null, 0, null));
    }
}
