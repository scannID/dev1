package com.scanny.repository;

import com.scanny.entity.RentLease;
import com.scanny.model.enums.RentLeaseStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface RentLeaseRepository extends JpaRepository<RentLease, String> {

    /** Active lease for a given unit, if any. */
    Optional<RentLease> findByUnit_IdAndStatus(String unitId, RentLeaseStatus status);

    /** All leases for a tenant, newest first. */
    List<RentLease> findByTenant_IdOrderByActivationDateDesc(String tenantId);

    /** All leases with a given status. */
    List<RentLease> findByStatus(RentLeaseStatus status);

    /** Leases that are ACTIVE and whose leaseEnd date is before or on today — candidates for expiry. */
    @Query("SELECT l FROM RentLease l WHERE l.status = 'ACTIVE' AND l.leaseEnd <= :today")
    List<RentLease> findExpiredActive(@Param("today") LocalDate today);

    /** Count of ACTIVE leases across a set of properties. */
    @Query("SELECT COUNT(l) FROM RentLease l WHERE l.status = 'ACTIVE' AND l.unit.property.id IN :propertyIds")
    long countActiveByPropertyIds(@Param("propertyIds") java.util.Collection<String> propertyIds);

    /** Lease with unit → property and tenant loaded (OSIV is off). */
    @Query("""
        SELECT l FROM RentLease l
        JOIN FETCH l.unit u
        JOIN FETCH u.property
        JOIN FETCH l.tenant
        WHERE l.id = :id
        """)
    Optional<RentLease> findByIdWithDetails(@Param("id") String id);

    /** Leases that are PENDING and whose activationDate is today or earlier — candidates for activation. */
    @Query("SELECT l FROM RentLease l WHERE l.status = 'PENDING' AND l.activationDate <= :today")
    List<RentLease> findPendingDueForActivation(@Param("today") LocalDate today);

    /**
     * Money taken at assignment for current occupants:
     * Σ (prepaidMonths × monthlyAmountSnapshot) across ACTIVE/PENDING leases
     * whose tenant is still active.
     */
    @Query("""
        SELECT COALESCE(SUM(l.prepaidMonths * l.monthlyAmountSnapshot), 0)
        FROM RentLease l
        WHERE l.unit.property.id IN :propertyIds
          AND l.status IN ('ACTIVE', 'PENDING')
          AND l.tenant.active = true
        """)
    long sumAssignmentCollectedByPropertyIds(
            @Param("propertyIds") java.util.Collection<String> propertyIds);

    /**
     * Security deposits held for current occupants: one month of rent each
     * (capped at {@code monthlyAmountSnapshot}).
     */
    @Query("""
        SELECT COALESCE(SUM(
            CASE
              WHEN l.depositAmountSnapshot <= 0 THEN 0
              WHEN l.depositAmountSnapshot > l.monthlyAmountSnapshot THEN l.monthlyAmountSnapshot
              ELSE l.depositAmountSnapshot
            END
        ), 0)
        FROM RentLease l
        WHERE l.unit.property.id IN :propertyIds
          AND l.status IN ('ACTIVE', 'PENDING')
          AND l.tenant.active = true
          AND l.securityDepositReceived = true
        """)
    long sumDepositsHeldByPropertyIds(
            @Param("propertyIds") java.util.Collection<String> propertyIds);

    /** How many current leases hold a security deposit. */
    @Query("""
        SELECT COUNT(l)
        FROM RentLease l
        WHERE l.unit.property.id IN :propertyIds
          AND l.status IN ('ACTIVE', 'PENDING')
          AND l.tenant.active = true
          AND l.securityDepositReceived = true
        """)
    long countDepositsHeldByPropertyIds(
            @Param("propertyIds") java.util.Collection<String> propertyIds);
}
