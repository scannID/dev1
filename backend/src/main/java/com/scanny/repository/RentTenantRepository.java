package com.scanny.repository;

import com.scanny.entity.RentTenant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface RentTenantRepository extends JpaRepository<RentTenant, String> {

    Optional<RentTenant> findByPayToken(String payToken);

    /** Active tenant for a unit (at most one). */
    Optional<RentTenant> findByUnit_IdAndActiveTrue(String unitId);

    /** All tenants (active + past) for a unit. */
    List<RentTenant> findByUnit_IdOrderByCreatedAtDesc(String unitId);

    /** All active tenants across the platform — used by the charge scheduler. */
    List<RentTenant> findByActiveTrue();

    /** All active tenants for a specific property (via unit.property). */
    List<RentTenant> findByUnit_Property_IdAndActiveTrue(String propertyId);

    /** All active tenants for specific units. */
    List<RentTenant> findByUnit_IdInAndActiveTrue(List<String> unitIds);

    /** Count of active tenants platform-wide — used by admin summary. */
    long countByActiveTrue();

    boolean existsByPayToken(String payToken);

    /**
     * Tenancies whose stored NIN matches after stripping spaces/hyphens and
     * uppercasing. Unit and property are loaded because OSIV is off.
     */
    @Query("""
        SELECT t FROM RentTenant t
        JOIN FETCH t.unit u
        JOIN FETCH u.property
        WHERE t.nationalIdNumber IS NOT NULL
          AND UPPER(REPLACE(REPLACE(TRIM(t.nationalIdNumber), ' ', ''), '-', '')) = :nin
        """)
    List<RentTenant> findByNormalizedNationalId(@Param("nin") String nin);
}
