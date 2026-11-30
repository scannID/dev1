package com.scanny.service;

import com.scanny.dto.RentDtos;
import com.scanny.entity.RentMaintenanceRequest;
import com.scanny.exception.ApiException;
import com.scanny.repository.RentMaintenanceRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manager-facing maintenance request reads/updates.
 *
 * <p>Mapping must happen inside a transaction because
 * {@code spring.jpa.open-in-view=false} and property/unit are LAZY.
 */
@Service
public class RentMaintenanceService {

    private final RentMaintenanceRepository maintenanceRepository;

    public RentMaintenanceService(RentMaintenanceRepository maintenanceRepository) {
        this.maintenanceRepository = maintenanceRepository;
    }

    @Transactional(readOnly = true)
    public List<RentDtos.MaintenanceRequest> listForProperty(String propertyId) {
        return maintenanceRepository.findByPropertyIdOrderBySubmittedAtDesc(propertyId)
                .stream()
                .map(RentDtos.MaintenanceRequest::from)
                .toList();
    }

    @Transactional
    public RentDtos.MaintenanceRequest updateStatus(String propertyId, String requestId, String status) {
        RentMaintenanceRequest r = maintenanceRepository.findByIdWithDetails(requestId)
                .orElseThrow(() -> new ApiException(404, "Request not found"));
        if (!r.getProperty().getId().equals(propertyId)) {
            throw new ApiException(403, "Forbidden");
        }
        r.setStatus(status);
        r.setUpdatedAt(Instant.now());
        if ("RESOLVED".equals(status) && r.getResolvedAt() == null) {
            r.setResolvedAt(Instant.now());
        }
        maintenanceRepository.save(r);
        return RentDtos.MaintenanceRequest.from(r);
    }
}
