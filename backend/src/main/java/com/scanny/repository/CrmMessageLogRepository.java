package com.scanny.repository;

import com.scanny.entity.CrmMessageLog;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmMessageLogRepository extends JpaRepository<CrmMessageLog, Long> {
    Optional<CrmMessageLog> findByMembershipIdAndMessageTypeAndChannel(
            String membershipId, String messageType, String channel
    );

    boolean existsByMembershipIdAndMessageTypeAndChannel(
            String membershipId, String messageType, String channel
    );

    List<CrmMessageLog> findByBusinessIdOrderByCreatedAtDesc(String businessId);

    long countByBusinessIdAndStatus(String businessId, String status);
}
