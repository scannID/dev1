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
}
