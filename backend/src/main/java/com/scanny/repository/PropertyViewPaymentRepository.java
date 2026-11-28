package com.scanny.repository;

import com.scanny.entity.PropertyViewPayment;
import com.scanny.model.enums.RentPaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface PropertyViewPaymentRepository extends JpaRepository<PropertyViewPayment, Long> {

    /**
     * Find a property view payment by transaction reference.
     */
    Optional<PropertyViewPayment> findByTransactionRef(String transactionRef);

    /**
     * Check if a viewer has already paid to view this property.
     * Used to prevent duplicate charges and allow re-access.
     */
    Optional<PropertyViewPayment> findByProperty_IdAndViewerPhoneAndStatus(
            String propertyId,
            String viewerPhone,
            RentPaymentStatus status
    );

    /** All view-payment attempts (gate interest) after cutoff. */
    @Query("SELECT p.createdAt FROM PropertyViewPayment p WHERE p.createdAt >= :cutoff")
    List<Instant> findCreatedAtsAfter(@Param("cutoff") Instant cutoff);

    /** Completed view payments (conversions) after cutoff. */
    @Query("""
        SELECT p.paidAt FROM PropertyViewPayment p
        WHERE p.status = com.scanny.model.enums.RentPaymentStatus.Completed
          AND p.paidAt IS NOT NULL
          AND p.paidAt >= :cutoff
        """)
    List<Instant> findCompletedPaidAtsAfter(@Param("cutoff") Instant cutoff);
}
