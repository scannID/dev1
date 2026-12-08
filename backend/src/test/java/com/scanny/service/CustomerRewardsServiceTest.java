package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

import com.scanny.dto.OperationsDtos;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.CrmOfferIssuance;
import com.scanny.entity.CustomerPhoneSession;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.repository.CustomerPhoneSessionRepository;
import com.scanny.repository.OrderFeedbackRepository;
import com.scanny.repository.OrderRepository;
import com.scanny.repository.ReservationRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CustomerRewardsServiceTest {

    @Mock OrderRepository orderRepository;
    @Mock OrderFeedbackRepository feedbackRepository;
    @Mock CustomerPhoneSessionRepository phoneSessionRepository;
    @Mock ReservationRepository reservationRepository;
    @Mock RestaurantCustomerMembershipRepository membershipRepository;
    @Mock CrmOfferRepository offerRepository;
    @Mock CrmOfferService crmOfferService;
    @Mock MerchantAccessService merchantAccessService;
    @Mock OutboxService outboxService;
    @Mock CrmMessagingService crmMessagingService;

    CustomerEngagementService service;

    @BeforeEach
    void setUp() {
        service = new CustomerEngagementService(
                orderRepository,
                feedbackRepository,
                phoneSessionRepository,
                reservationRepository,
                membershipRepository,
                offerRepository,
                crmOfferService,
                merchantAccessService,
                outboxService,
                crmMessagingService,
                100
        );
    }

    @Test
    void rewardsReturnsEmptyWhenNoMembership() {
        CustomerPhoneSession session = new CustomerPhoneSession();
        session.setPhoneNormalized("256700000001");
        session.setSessionToken("tok");
        session.setSessionExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));
        when(phoneSessionRepository.findBySessionTokenAndSessionExpiresAtAfter(
                org.mockito.ArgumentMatchers.eq("tok"), org.mockito.ArgumentMatchers.any()
        )).thenReturn(Optional.of(session));
        when(membershipRepository.findByBusinessIdAndPhone("biz-1", "256700000001"))
                .thenReturn(Optional.empty());

        OperationsDtos.CustomerRewardsResponse rewards = service.rewardsForBusiness("biz-1", "tok");
        assertNull(rewards.membershipId());
        assertEquals(0, rewards.points());
        assertFalse(rewards.marketingConsent());
        assertTrue(rewards.openOffers().isEmpty());
    }

    @Test
    void rewardsReturnsPointsReferralAndOpenOffers() {
        CustomerPhoneSession session = new CustomerPhoneSession();
        session.setPhoneNormalized("256700000001");
        session.setSessionToken("tok");
        session.setSessionExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));
        when(phoneSessionRepository.findBySessionTokenAndSessionExpiresAtAfter(
                org.mockito.ArgumentMatchers.eq("tok"), org.mockito.ArgumentMatchers.any()
        )).thenReturn(Optional.of(session));

        RestaurantCustomerMembership membership = new RestaurantCustomerMembership();
        membership.setId("mem-1");
        membership.setBusinessId("biz-1");
        membership.setLoyaltyPointsBalance(40);
        membership.setReferralCode("REFABC");
        membership.setMarketingConsent(true);
        when(membershipRepository.findByBusinessIdAndPhone("biz-1", "256700000001"))
                .thenReturn(Optional.of(membership));

        CrmOffer offer = new CrmOffer();
        offer.setId("off-1");
        offer.setTitle("Welcome");
        when(offerRepository.findByBusinessIdOrderByCreatedAtDesc("biz-1")).thenReturn(List.of(offer));

        CrmOfferIssuance issuance = new CrmOfferIssuance();
        issuance.setOfferId("off-1");
        issuance.setCode("OFFWELCOME1");
        issuance.setExpiresAt(Instant.now().plus(3, ChronoUnit.DAYS));
        when(crmOfferService.unusedIssuedForMembership("mem-1")).thenReturn(List.of(issuance));

        OperationsDtos.CustomerRewardsResponse rewards = service.rewardsForBusiness("biz-1", "tok");
        assertEquals("mem-1", rewards.membershipId());
        assertEquals(40, rewards.points());
        assertEquals(100, rewards.rewardThreshold());
        assertEquals("REFABC", rewards.referralCode());
        assertTrue(rewards.marketingConsent());
        assertEquals(1, rewards.openOffers().size());
        assertEquals("OFFWELCOME1", rewards.openOffers().get(0).code());
        assertEquals("Welcome", rewards.openOffers().get(0).title());
    }
}
