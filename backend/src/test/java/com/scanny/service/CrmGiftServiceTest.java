package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmOffer;
import com.scanny.entity.RestaurantCustomer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CrmGiftServiceTest {

    @Mock MerchantAccessService merchantAccessService;
    @Mock RestaurantCustomerMembershipRepository membershipRepository;
    @Mock BusinessRepository businessRepository;
    @Mock CrmOfferRepository offerRepository;
    @Mock CrmOfferService offerService;
    @Mock CrmMessagingService messagingService;

    CrmGiftService service;

    @BeforeEach
    void setUp() {
        service = new CrmGiftService(
                merchantAccessService,
                membershipRepository,
                businessRepository,
                offerRepository,
                offerService,
                messagingService
        );
    }

    @Test
    void sendGiftIssuesFreshCodeAndAttemptsWhatsApp() {
        RestaurantCustomer customer = new RestaurantCustomer();
        customer.setDisplayName("Ada");
        customer.setPhoneNormalized("256700000001");
        RestaurantCustomerMembership membership = new RestaurantCustomerMembership();
        membership.setId("mem-1");
        membership.setBusinessId("biz-1");
        membership.setCustomer(customer);
        membership.setMarketingConsent(true);
        when(membershipRepository.findById("mem-1")).thenReturn(Optional.of(membership));

        CrmOffer offer = new CrmOffer();
        offer.setId("off-1");
        offer.setBusinessId("biz-1");
        offer.setTitle("Lunch treat");
        offer.setExpiryDays(7);
        offer.setActive(true);
        when(offerService.requireOfferForBusiness("biz-1", "off-1")).thenReturn(offer);

        CrmDtos.IssuanceResponse issuance = new CrmDtos.IssuanceResponse(
                "iss-1", "off-1", "mem-1", "OFFABC123", "ISSUED",
                Instant.parse("2030-01-01T00:00:00Z"), Instant.now(), null
        );
        when(offerService.issueOfferFresh(offer, membership)).thenReturn(issuance);

        Business business = new Business();
        business.setName("Cafe");
        business.setType(com.scanny.model.enums.BusinessType.RESTAURANT);
        when(businessRepository.findById("biz-1")).thenReturn(Optional.of(business));
        when(messagingService.sendIfConsented(any(), anyString(), anyString(), anyList(), anyString(), anyBoolean()))
                .thenReturn(false);

        CrmDtos.SendGiftResponse result = service.sendGift(
                "biz-1",
                new CrmDtos.SendGiftRequest("mem-1", "off-1", null, null, null, null, null)
        );

        assertEquals("OFFABC123", result.issuance().code());
        assertFalse(result.whatsappSent());
        verify(offerService).issueOfferFresh(offer, membership);
        verify(messagingService).sendIfConsented(
                eq(membership),
                eq("GIFT:iss-1"),
                anyString(),
                anyList(),
                anyString(),
                eq(true)
        );
    }
}
