package com.scanny.repository;

import com.scanny.entity.RestaurantCustomerMembership;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RestaurantCustomerMembershipRepository extends JpaRepository<RestaurantCustomerMembership, String> {

    Optional<RestaurantCustomerMembership> findByCustomer_IdAndBusinessId(String customerId, String businessId);

    List<RestaurantCustomerMembership> findByBusinessIdOrderByLastOrderAtDesc(String businessId);

    Optional<RestaurantCustomerMembership> findByReferralCode(String referralCode);

    long countByBusinessId(String businessId);

    long countByBusinessIdAndOrderCountGreaterThanEqual(String businessId, int orderCount);

    long countByBusinessIdAndMarketingConsentTrueAndUnsubscribedAtIsNull(String businessId);

    long countByBusinessIdAndLastOrderAtBefore(String businessId, Instant cutoff);

    @Query("""
            select m from RestaurantCustomerMembership m
            where m.businessId = :businessId
              and m.marketingConsent = true
              and m.unsubscribedAt is null
              and m.lastOrderAt < :cutoff
            """)
    List<RestaurantCustomerMembership> findInactiveConsented(
            @Param("businessId") String businessId,
            @Param("cutoff") Instant cutoff
    );

    @Query("""
            select m from RestaurantCustomerMembership m
            where m.marketingConsent = true
              and m.unsubscribedAt is null
              and m.lastOrderAt < :cutoff
            """)
    List<RestaurantCustomerMembership> findAllInactiveConsented(@Param("cutoff") Instant cutoff);

    List<RestaurantCustomerMembership> findByBusinessIdAndMarketingConsentTrueAndUnsubscribedAtIsNull(
            String businessId
    );

    @Query("""
            select m from RestaurantCustomerMembership m
            join m.customer c
            where m.businessId = :businessId and c.phoneNormalized = :phone
            """)
    Optional<RestaurantCustomerMembership> findByBusinessIdAndPhone(
            @Param("businessId") String businessId,
            @Param("phone") String phone
    );

    long countByBusinessIdAndReferredByMembershipIdIsNotNull(String businessId);
}
