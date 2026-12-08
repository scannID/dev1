package com.scanny.repository;

import com.scanny.entity.CrmOfferIssuance;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmOfferIssuanceRepository extends JpaRepository<CrmOfferIssuance, String> {
    Optional<CrmOfferIssuance> findByCode(String code);

    List<CrmOfferIssuance> findByMembershipIdOrderByIssuedAtDesc(String membershipId);

    List<CrmOfferIssuance> findByBusinessIdAndStatus(String businessId, String status);

    boolean existsByMembershipIdAndOfferIdAndStatusIn(String membershipId, String offerId, List<String> statuses);

    boolean existsByBusinessIdAndDeviceIdAndOfferIdAndStatusIn(
            String businessId, String deviceId, String offerId, List<String> statuses
    );

    Optional<CrmOfferIssuance> findFirstByBusinessIdAndDeviceIdAndOfferIdOrderByIssuedAtDesc(
            String businessId, String deviceId, String offerId
    );

    List<CrmOfferIssuance> findByBusinessIdAndDeviceIdOrderByIssuedAtDesc(String businessId, String deviceId);

    long countByBusinessIdAndStatus(String businessId, String status);
}
