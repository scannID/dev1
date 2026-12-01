package com.scanny.repository;

import com.scanny.entity.RentChecklist;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RentChecklistRepository extends JpaRepository<RentChecklist, String> {

    Optional<RentChecklist> findByLeaseIdAndChecklistType(String leaseId, String checklistType);
}
