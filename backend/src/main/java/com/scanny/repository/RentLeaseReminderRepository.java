package com.scanny.repository;

import com.scanny.entity.RentLeaseReminder;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface RentLeaseReminderRepository extends JpaRepository<RentLeaseReminder, String> {

    /** De-duplication check: has this reminder already been queued for this lease and channel? */
    boolean existsByLease_IdAndEventTypeAndChannel(String leaseId, String eventType, String channel);

    /** Unsent rows — for a future real delivery worker. */
    @Query("SELECT r FROM RentLeaseReminder r WHERE r.sentAt IS NULL ORDER BY r.createdAt ASC")
    List<RentLeaseReminder> findUnsent();

    List<RentLeaseReminder> findByLease_IdOrderByCreatedAtDesc(String leaseId);
}
