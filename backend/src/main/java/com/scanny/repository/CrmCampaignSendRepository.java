package com.scanny.repository;

import com.scanny.entity.CrmCampaignSend;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmCampaignSendRepository extends JpaRepository<CrmCampaignSend, Long> {
    List<CrmCampaignSend> findByCampaignId(String campaignId);

    long countByCampaignIdAndStatus(String campaignId, String status);

    boolean existsByCampaignIdAndMembershipId(String campaignId, String membershipId);
}
