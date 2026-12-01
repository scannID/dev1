package com.scanny.repository;

import com.scanny.entity.RentChecklistItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RentChecklistItemRepository extends JpaRepository<RentChecklistItem, String> {

    List<RentChecklistItem> findByChecklistIdOrderBySortOrderAsc(String checklistId);
}
