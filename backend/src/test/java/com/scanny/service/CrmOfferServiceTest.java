package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.CrmOfferIssuance;
import com.scanny.entity.RestaurantCustomer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.exception.ApiException;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferIssuanceRepository;
import com.scanny.repository.CrmOfferRedemptionRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CrmOfferServiceTest {

    @Mock CrmOfferRepository offerRepository;
    @Mock CrmOfferIssuanceRepository issuanceRepository;
    @Mock CrmOfferRedemptionRepository redemptionRepository;
    @Mock MerchantAccessService merchantAccessService;
    @Mock BusinessRepository businessRepository;

    CrmOfferService service;

    @BeforeEach
    void setUp() {
        service = new CrmOfferService(
                offerRepository,
                issuanceRepository,
                redemptionRepository,
                merchantAccessService,
                businessRepository
        );
    }

    @Test
    void redeemOnceThenRejectSecond() {
        CrmOfferIssuance issuance = new CrmOfferIssuance();
        issuance.setId("iss-1");
        issuance.setBusinessId("biz-1");
        issuance.setCode("OFFABCDEF12");
        issuance.setStatus("ISSUED");
        issuance.setExpiresAt(Instant.now().plus(3, ChronoUnit.DAYS));

        when(issuanceRepository.findByCode("OFFABCDEF12")).thenReturn(Optional.of(issuance));
        when(redemptionRepository.existsByIssuanceId("iss-1")).thenReturn(false);
        when(issuanceRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(redemptionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CrmDtos.IssuanceResponse first = service.redeem(
                "biz-1", new CrmDtos.RedeemRequest("OFFABCDEF12", "ORD-1", "staff")
        );
        assertEquals("REDEEMED", first.status());

        ApiException ex = assertThrows(ApiException.class, () ->
                service.redeem("biz-1", new CrmDtos.RedeemRequest("OFFABCDEF12", "ORD-2", "staff"))
        );
        assertEquals(409, ex.getStatus());
    }

    @Test
    void rejectExpiredCode() {
        CrmOfferIssuance issuance = new CrmOfferIssuance();
        issuance.setId("iss-2");
        issuance.setBusinessId("biz-1");
        issuance.setCode("OFFEXPIRED1");
        issuance.setStatus("ISSUED");
        issuance.setExpiresAt(Instant.now().minus(1, ChronoUnit.DAYS));

        when(issuanceRepository.findByCode("OFFEXPIRED1")).thenReturn(Optional.of(issuance));
        when(redemptionRepository.existsByIssuanceId("iss-2")).thenReturn(false);
        when(issuanceRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ApiException ex = assertThrows(ApiException.class, () ->
                service.redeem("biz-1", new CrmDtos.RedeemRequest("OFFEXPIRED1", "ORD-9", "staff"))
        );
        assertEquals(400, ex.getStatus());
        assertEquals("EXPIRED", issuance.getStatus());
    }

    @Test
    void issueWelcomeForMembership() {
        when(offerRepository.findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc("biz-1", "WELCOME"))
                .thenReturn(Optional.empty());
        when(offerRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(issuanceRepository.existsByMembershipIdAndOfferIdAndStatusIn(any(), any(), any())).thenReturn(false);
        when(issuanceRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CrmOffer offer = service.ensureDefaultWelcomeOffer("biz-1");
        RestaurantCustomer customer = new RestaurantCustomer();
        customer.setId("c1");
        customer.setPhoneNormalized("256700000001");
        RestaurantCustomerMembership membership = new RestaurantCustomerMembership();
        membership.setId("m1");
        membership.setBusinessId("biz-1");
        membership.setCustomer(customer);

        CrmDtos.IssuanceResponse issuance = service.issueOffer(offer, membership);
        assertEquals("ISSUED", issuance.status());
        verify(issuanceRepository).save(any());
    }
}
