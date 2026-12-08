package com.scanny.repository;

import com.scanny.entity.CrmCampaign;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmCampaignRepository extends JpaRepository<CrmCampaign, String> {
    List<CrmCampaign> findByBusinessIdOrderByCreatedAtDesc(String businessId);

    List<CrmCampaign> findByStatusAndScheduledAtLessThanEqual(String status, Instant when);
}
