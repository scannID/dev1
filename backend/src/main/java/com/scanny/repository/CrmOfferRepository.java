package com.scanny.repository;

import com.scanny.entity.CrmOffer;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmOfferRepository extends JpaRepository<CrmOffer, String> {
    List<CrmOffer> findByBusinessIdOrderByCreatedAtDesc(String businessId);

    Optional<CrmOffer> findFirstByBusinessIdAndOfferTypeAndActiveTrueOrderByCreatedAtDesc(
            String businessId, String offerType
    );

    Optional<CrmOffer> findFirstByBusinessIdAndOfferTypeOrderByUpdatedAtDesc(
            String businessId, String offerType
    );

    List<CrmOffer> findByBusinessIdAndOfferType(String businessId, String offerType);
}
