package com.scanny.repository;

import com.scanny.entity.RentDepositLedgerEntry;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface RentDepositLedgerRepository extends JpaRepository<RentDepositLedgerEntry, String> {

    List<RentDepositLedgerEntry> findByUnitIdOrderByCreatedAtDesc(String unitId);

    /** Deposit currently held for a unit: RECEIVED minus DEDUCTION and REFUND. */
    @Query("""
        SELECT COALESCE(SUM(CASE WHEN e.entryType = 'RECEIVED' THEN e.amount ELSE -e.amount END), 0)
        FROM RentDepositLedgerEntry e
        WHERE e.unitId = :unitId
        """)
    long sumHeldByUnitId(@Param("unitId") String unitId);

    /** Deposits currently held across a set of properties. */
    @Query("""
        SELECT COALESCE(SUM(CASE WHEN e.entryType = 'RECEIVED' THEN e.amount ELSE -e.amount END), 0)
        FROM RentDepositLedgerEntry e
        WHERE e.propertyId IN :propertyIds
        """)
    long sumHeldByPropertyIds(@Param("propertyIds") Collection<String> propertyIds);

    /** Total security deposit amounts refunded across properties. */
    @Query("""
        SELECT COALESCE(SUM(e.amount), 0)
        FROM RentDepositLedgerEntry e
        WHERE e.propertyId IN :propertyIds
          AND e.entryType = 'REFUND'
        """)
    long sumRefundedByPropertyIds(@Param("propertyIds") Collection<String> propertyIds);

    /** Sum of ledger amounts for one unit filtered by entry type. */
    @Query("""
        SELECT COALESCE(SUM(e.amount), 0)
        FROM RentDepositLedgerEntry e
        WHERE e.unitId = :unitId
          AND e.entryType = :entryType
        """)
    long sumByUnitIdAndEntryType(
            @Param("unitId") String unitId,
            @Param("entryType") String entryType);

    /** Recent refund rows across properties (newest first). */
    List<RentDepositLedgerEntry> findByPropertyIdInAndEntryTypeOrderByCreatedAtDesc(
            Collection<String> propertyIds, String entryType);
}
