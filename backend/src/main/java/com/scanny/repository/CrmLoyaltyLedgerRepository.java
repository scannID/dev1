package com.scanny.repository;

import com.scanny.entity.CrmLoyaltyLedgerEntry;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CrmLoyaltyLedgerRepository extends JpaRepository<CrmLoyaltyLedgerEntry, Long> {
    List<CrmLoyaltyLedgerEntry> findByMembershipIdOrderByCreatedAtDesc(String membershipId);

    boolean existsByMembershipIdAndOrderIdAndReason(String membershipId, String orderId, String reason);

    @Query("select coalesce(sum(e.deltaPoints), 0) from CrmLoyaltyLedgerEntry e where e.businessId = :businessId and e.deltaPoints > 0")
    long sumIssuedPoints(@Param("businessId") String businessId);

    @Query("select coalesce(sum(-e.deltaPoints), 0) from CrmLoyaltyLedgerEntry e where e.businessId = :businessId and e.deltaPoints < 0")
    long sumRedeemedPoints(@Param("businessId") String businessId);
}
