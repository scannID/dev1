package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.Business;
import com.scanny.entity.CrmOffer;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.BusinessType;
import com.scanny.repository.BusinessRepository;
import com.scanny.repository.CrmOfferIssuanceRepository;
import com.scanny.repository.CrmOfferRepository;
import com.scanny.security.MerchantAccessService;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CrmWelcomeServiceTest {

    @Mock CrmOfferRepository offerRepository;
    @Mock CrmOfferIssuanceRepository issuanceRepository;
    @Mock CrmOfferService offerService;
    @Mock MerchantAccessService merchantAccessService;
    @Mock BusinessRepository businessRepository;

    CrmWelcomeService service;

    @BeforeEach
    void setUp() {
        service = new CrmWelcomeService(
                offerRepository, issuanceRepository, offerService, merchantAccessService, businessRepository
        );
    }

    @Test
    void resolveDoesNothingWhenMerchantDisabled() {
        stubRestaurant("biz-1");
        when(offerRepository.findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                "biz-1", CrmOfferService.TYPE_WELCOME
        )).thenReturn(Optional.empty());

        CrmDtos.DeviceWelcomeResponse response = service.resolveForDevice("biz-1", "SCN-device-1");

        assertFalse(response.enabled());
        assertFalse(response.hasOffer());
        verify(offerService, never()).issueOfferForDevice(any(), any(), any());
    }

    @Test
    void resolveDoesNothingForHotels() {
        Business hotel = new Business();
        hotel.setId("biz-hotel");
        hotel.setType(BusinessType.HOTEL);
        when(businessRepository.findById("biz-hotel")).thenReturn(Optional.of(hotel));

        CrmDtos.DeviceWelcomeResponse response = service.resolveForDevice("biz-hotel", "SCN-device-1");

        assertFalse(response.enabled());
        assertFalse(response.hasOffer());
        verify(offerRepository, never()).findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                any(), any()
        );
        verify(offerService, never()).issueOfferForDevice(any(), any(), any());
    }

    @Test
    void resolveIssuesOnceForFirstDeviceVisit() {
        stubRestaurant("biz-1");
        CrmOffer welcome = new CrmOffer();
        welcome.setId("offer-1");
        welcome.setBusinessId("biz-1");
        welcome.setOfferType(CrmOfferService.TYPE_WELCOME);
        welcome.setTitle("Free drink on us");
        welcome.setDescription("Show staff");
        welcome.setRewardKind(CrmWelcomeService.KIND_FREE_DRINK);
        welcome.setActive(true);

        when(offerRepository.findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
                "biz-1", CrmOfferService.TYPE_WELCOME
        )).thenReturn(Optional.of(welcome));
        when(issuanceRepository.findFirstByBusinessIdAndDeviceIdAndOfferIdOrderByIssuedAtDesc(
                "biz-1", "SCN-device-1", "offer-1"
        )).thenReturn(Optional.empty());
        when(offerService.issueOfferForDevice(eq(welcome), eq("biz-1"), eq("SCN-device-1")))
                .thenReturn(new CrmDtos.IssuanceResponse(
                        "iss-1", "offer-1", null, "OFFABC12345", "ISSUED",
                        Instant.now().plusSeconds(86400), Instant.now(), null
                ));

        CrmDtos.DeviceWelcomeResponse response = service.resolveForDevice("biz-1", "SCN-device-1");

        assertTrue(response.enabled());
        assertTrue(response.firstVisit());
        assertTrue(response.hasOffer());
        assertEquals("OFFABC12345", response.code());
        assertEquals(CrmWelcomeService.KIND_FREE_DRINK, response.rewardKind());
    }

    @Test
    void saveSettingsCanStayDisabled() {
        stubRestaurant("biz-1");
        when(offerRepository.findByBusinessIdAndOfferType("biz-1", CrmOfferService.TYPE_WELCOME))
                .thenReturn(List.of());
        when(offerRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CrmDtos.WelcomeSettingsResponse saved = service.saveSettings(
                "biz-1",
                new CrmDtos.WelcomeSettingsRequest(false, "FREE_BITE", null, null, 5)
        );

        assertFalse(saved.enabled());
        assertEquals(CrmWelcomeService.KIND_FREE_BITE, saved.rewardKind());
        assertEquals(5, saved.expiryDays());
    }

    @Test
    void saveSettingsRejectsHotels() {
        Business hotel = new Business();
        hotel.setId("biz-hotel");
        hotel.setType(BusinessType.HOTEL);
        when(businessRepository.findById("biz-hotel")).thenReturn(Optional.of(hotel));

        ApiException ex = assertThrows(ApiException.class, () -> service.saveSettings(
                "biz-hotel",
                new CrmDtos.WelcomeSettingsRequest(true, "FREE_DRINK", null, null, 7)
        ));
        assertEquals(400, ex.getStatus());
    }

    private void stubRestaurant(String businessId) {
        Business restaurant = new Business();
        restaurant.setId(businessId);
        restaurant.setType(BusinessType.RESTAURANT);
        when(businessRepository.findById(businessId)).thenReturn(Optional.of(restaurant));
    }
}
