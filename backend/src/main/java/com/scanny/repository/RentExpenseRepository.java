package com.scanny.repository;

import com.scanny.entity.RentExpense;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface RentExpenseRepository extends JpaRepository<RentExpense, String> {

    List<RentExpense> findByPropertyIdAndSpentOnGreaterThanEqualAndSpentOnLessThanOrderBySpentOnDesc(
            String propertyId, LocalDate fromInclusive, LocalDate toExclusive);

    Page<RentExpense> findByPropertyIdOrderBySpentOnDescCreatedAtDesc(String propertyId, Pageable pageable);

    @Query("""
        SELECT COALESCE(SUM(e.amount), 0)
        FROM RentExpense e
        WHERE e.propertyId = :propertyId
          AND e.spentOn >= :fromInclusive
          AND e.spentOn < :toExclusive
        """)
    long sumByPropertyIdBetween(
            @Param("propertyId") String propertyId,
            @Param("fromInclusive") LocalDate fromInclusive,
            @Param("toExclusive") LocalDate toExclusive);

    @Query("""
        SELECT COALESCE(SUM(e.amount), 0)
        FROM RentExpense e
        WHERE e.propertyId = :propertyId
        """)
    long sumByPropertyId(@Param("propertyId") String propertyId);

    long countByPropertyId(String propertyId);
}
