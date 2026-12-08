package com.scanny.service;

import com.scanny.dto.CrmDtos;
import com.scanny.entity.RestaurantCustomer;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import com.scanny.repository.RestaurantCustomerRepository;
import com.scanny.security.MerchantAccessService;
import com.scanny.util.CodeUtils;
import com.scanny.util.PhoneUtils;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RestaurantCustomerService {

    private final RestaurantCustomerRepository customerRepository;
    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final MerchantAccessService merchantAccessService;

    public RestaurantCustomerService(
            RestaurantCustomerRepository customerRepository,
            RestaurantCustomerMembershipRepository membershipRepository,
            MerchantAccessService merchantAccessService
    ) {
        this.customerRepository = customerRepository;
        this.membershipRepository = membershipRepository;
        this.merchantAccessService = merchantAccessService;
    }

    /**
     * Soft upsert: every order with a phone creates/updates membership for that business.
     * Explicit marketing opt-in only sets consent when {@code marketingOptIn} is true.
     */
    @Transactional
    public CrmDtos.UpsertResult upsertFromOrder(
            String businessId,
            String rawPhone,
            String displayName,
            boolean marketingOptIn,
            String referralCode
    ) {
        String phone = PhoneUtils.normalize(rawPhone);
        if (phone.isBlank()) {
            return null;
        }
        Instant now = Instant.now();
        String name = displayName != null ? displayName.trim() : "";

        RestaurantCustomer customer = customerRepository.findByPhoneNormalized(phone).orElseGet(() -> {
            RestaurantCustomer created = new RestaurantCustomer();
            created.setId(UUID.randomUUID().toString());
            created.setPhoneNormalized(phone);
            created.setDisplayName(name);
            created.setCreatedAt(now);
            created.setUpdatedAt(now);
            return customerRepository.save(created);
        });
        if (!name.isBlank() && !name.equals(customer.getDisplayName())) {
            customer.setDisplayName(name);
            customer.setUpdatedAt(now);
            customerRepository.save(customer);
        }

        var existing = membershipRepository.findByCustomer_IdAndBusinessId(customer.getId(), businessId);
        boolean created = existing.isEmpty();
        RestaurantCustomerMembership membership = existing.orElseGet(() -> {
            RestaurantCustomerMembership m = new RestaurantCustomerMembership();
            m.setId(UUID.randomUUID().toString());
            m.setCustomer(customer);
            m.setBusinessId(businessId);
            m.setFirstOrderAt(now);
            m.setLastOrderAt(now);
            m.setOrderCount(0);
            m.setReferralCode(generateReferralCode());
            m.setCreatedAt(now);
            m.setUpdatedAt(now);
            return m;
        });

        membership.setLastOrderAt(now);
        membership.setOrderCount(membership.getOrderCount() + 1);
        membership.setUpdatedAt(now);

        boolean firstOptIn = false;
        if (marketingOptIn && !membership.isMarketingConsent()) {
            membership.setMarketingConsent(true);
            membership.setMarketingOptedInAt(now);
            membership.setUnsubscribedAt(null);
            firstOptIn = true;
        }

        if (created && referralCode != null && !referralCode.isBlank()) {
            try {
                var referrer = membershipRepository.findByReferralCode(referralCode.trim().toUpperCase()).orElse(null);
                if (referrer != null
                        && referrer.getBusinessId().equals(businessId)
                        && referrer.getCustomer() != null
                        && !referrer.getCustomer().getId().equals(customer.getId())) {
                    membership.setReferredByMembershipId(referrer.getId());
                }
            } catch (Exception ignored) {
                // Referral is best-effort — never block order placement.
            }
        }

        RestaurantCustomerMembership saved = membershipRepository.save(membership);
        return new CrmDtos.UpsertResult(saved, created, firstOptIn);
    }

    @Transactional(readOnly = true)
    public CrmDtos.CustomersListResponse listForBusiness(String businessId) {
        merchantAccessService.assertOwnsBusinessId(businessId);
        List<CrmDtos.CustomerRow> rows = membershipRepository.findByBusinessIdOrderByLastOrderAtDesc(businessId)
                .stream()
                .map(CrmDtos.CustomerRow::from)
                .toList();
        return new CrmDtos.CustomersListResponse(rows);
    }

    @Transactional
    public void unsubscribe(String membershipId) {
        membershipRepository.findById(membershipId).ifPresent(m -> {
            m.setMarketingConsent(false);
            m.setUnsubscribedAt(Instant.now());
            m.setUpdatedAt(Instant.now());
            membershipRepository.save(m);
        });
    }

    private static String generateReferralCode() {
        return ("REF" + CodeUtils.randomToken(8)).toUpperCase();
    }
}
