package com.scanny.repository;

import com.scanny.entity.RentViewingLead;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RentViewingLeadRepository extends JpaRepository<RentViewingLead, String> {

    List<RentViewingLead> findByPropertyIdOrderByUpdatedAtDesc(String propertyId);
}
