package com.scanny.repository;

import com.scanny.entity.CrmOfferRedemption;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmOfferRedemptionRepository extends JpaRepository<CrmOfferRedemption, Long> {
    boolean existsByIssuanceId(String issuanceId);

    long countByIssuanceIdIn(java.util.Collection<String> issuanceIds);
}
