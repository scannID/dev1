package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.RestaurantCustomer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.repository.RestaurantCustomerRepository;
import com.scanny.security.MerchantAccessService;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class RestaurantCustomerServiceTest {

    @Mock RestaurantCustomerRepository customerRepository;
    @Mock RestaurantCustomerMembershipRepository membershipRepository;
    @Mock MerchantAccessService merchantAccessService;

    RestaurantCustomerService service;

    @BeforeEach
    void setUp() {
        service = new RestaurantCustomerService(customerRepository, membershipRepository, merchantAccessService);
    }

    @Test
    void upsertCreatesMembershipAndOptInOnlyWhenRequested() {
        when(customerRepository.findByPhoneNormalized("256700000001")).thenReturn(Optional.empty());
        when(customerRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(membershipRepository.findByCustomer_IdAndBusinessId(any(), any())).thenReturn(Optional.empty());
        AtomicReference<RestaurantCustomerMembership> saved = new AtomicReference<>();
        when(membershipRepository.save(any())).thenAnswer(inv -> {
            RestaurantCustomerMembership m = inv.getArgument(0);
            saved.set(m);
            return m;
        });

        CrmDtos.UpsertResult first = service.upsertFromOrder(
                "biz-1", "0700000001", "Ada", false, null
        );
        assertNotNull(first);
        assertTrue(first.created());
        assertFalse(first.membership().isMarketingConsent());
        assertEquals(1, first.membership().getOrderCount());

        RestaurantCustomer customer = first.membership().getCustomer();
        when(customerRepository.findByPhoneNormalized("256700000001")).thenReturn(Optional.of(customer));
        when(membershipRepository.findByCustomer_IdAndBusinessId(customer.getId(), "biz-1"))
                .thenReturn(Optional.of(first.membership()));

        CrmDtos.UpsertResult second = service.upsertFromOrder(
                "biz-1", "0700000001", "Ada", true, null
        );
        assertNotNull(second);
        assertFalse(second.created());
        assertTrue(second.firstOptIn());
        assertTrue(second.membership().isMarketingConsent());
        assertEquals(2, second.membership().getOrderCount());
    }
}
