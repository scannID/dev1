package com.scanny.service;

import com.scanny.dto.RentDtos;
import com.scanny.entity.RentMaintenanceRequest;
import com.scanny.entity.RentProperty;
import com.scanny.entity.RentUnit;
import com.scanny.exception.ApiException;
import com.scanny.repository.RentMaintenanceRepository;
import com.scanny.repository.RentPropertyRepository;
import com.scanny.repository.RentTenantRepository;
import com.scanny.repository.RentUnitRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tenant maintenance requests submitted via QR pay tokens.
 * Kept separate from {@link RentPaymentService} payment flow.
 */
@Service
public class RentMaintenanceService {

    private final RentMaintenanceRepository maintenanceRepository;
    private final RentPropertyRepository propertyRepository;
    private final RentUnitRepository unitRepository;
    private final RentTenantRepository tenantRepository;

    public RentMaintenanceService(
            RentMaintenanceRepository maintenanceRepository,
            RentPropertyRepository propertyRepository,
            RentUnitRepository unitRepository,
            RentTenantRepository tenantRepository) {
        this.maintenanceRepository = maintenanceRepository;
        this.propertyRepository = propertyRepository;
        this.unitRepository = unitRepository;
        this.tenantRepository = tenantRepository;
    }

    @Transactional
    public RentDtos.MaintenanceRequest submitMaintenanceRequest(
            String token, RentDtos.SubmitMaintenanceRequest req) {
        ResolvedToken resolved = resolveToken(token, true);

        RentMaintenanceRequest r = new RentMaintenanceRequest();
        r.setId(UUID.randomUUID().toString());
        r.setProperty(resolved.property());
        r.setUnit(resolved.unit());
        r.setTenantName(req.tenantName());
        r.setTenantPhone(req.tenantPhone());
        r.setTitle(req.title());
        r.setDescription(req.description());
        r.setPriority(req.priority() != null && !req.priority().isBlank()
                ? req.priority().toUpperCase() : "NORMAL");
        r.setStatus("OPEN");
        r.setSubmittedAt(Instant.now());
        r.setCreatedBy("tenant");
        maintenanceRepository.save(r);
        return RentDtos.MaintenanceRequest.from(
                maintenanceRepository.findByIdWithDetails(r.getId()).orElse(r));
    }

    @Transactional(readOnly = true)
    public List<RentDtos.MaintenanceRequest> listMaintenanceByToken(String token) {
        ResolvedToken resolved = resolveToken(token, false);
        if (resolved == null) {
            return List.of();
        }
        if (resolved.unit() != null) {
            return maintenanceRepository.findByUnitIdOrderBySubmittedAtDesc(resolved.unit().getId())
                    .stream().map(RentDtos.MaintenanceRequest::from).toList();
        }
        return maintenanceRepository.findByPropertyIdOrderBySubmittedAtDesc(resolved.property().getId())
                .stream().map(RentDtos.MaintenanceRequest::from).toList();
    }

    /** Manager dashboard: list all maintenance requests for a property. */
    @Transactional(readOnly = true)
    public List<RentDtos.MaintenanceRequest> listForProperty(String propertyId) {
        return maintenanceRepository.findByPropertyIdOrderBySubmittedAtDesc(propertyId)
                .stream()
                .map(RentDtos.MaintenanceRequest::from)
                .toList();
    }

    /** Manager dashboard: update request status (OPEN → IN_PROGRESS → RESOLVED → CLOSED). */
    @Transactional
    public RentDtos.MaintenanceRequest updateStatus(String propertyId, String requestId, String status) {
        RentMaintenanceRequest r = maintenanceRepository.findByIdWithDetails(requestId)
                .orElseThrow(() -> new ApiException(404, "Request not found"));
        if (!r.getProperty().getId().equals(propertyId)) {
            throw new ApiException(403, "Forbidden");
        }
        String normalized = status != null ? status.trim().toUpperCase() : "";
        if (normalized.isBlank()) {
            throw new ApiException(400, "Status is required");
        }
        r.setStatus(normalized);
        r.setUpdatedAt(Instant.now());
        if ("RESOLVED".equals(normalized) && r.getResolvedAt() == null) {
            r.setResolvedAt(Instant.now());
        }
        maintenanceRepository.save(r);
        return RentDtos.MaintenanceRequest.from(r);
    }

    /**
     * Manager dashboard / kanban: partial update of a maintenance request.
     * Every argument is optional (null = no change); at least one must be provided.
     * A blank {@code assigneeName} clears the assignee.
     */
    @Transactional
    public RentDtos.MaintenanceRequest update(
            String propertyId, String requestId,
            String status, String priority, String assigneeName, Integer boardOrder) {

        RentMaintenanceRequest r = maintenanceRepository.findByIdWithDetails(requestId)
                .orElseThrow(() -> new ApiException(404, "Request not found"));
        if (!r.getProperty().getId().equals(propertyId)) {
            throw new ApiException(403, "Forbidden");
        }

        boolean hasStatus = status != null && !status.isBlank();
        boolean hasPriority = priority != null && !priority.isBlank();
        if (!hasStatus && !hasPriority && assigneeName == null && boardOrder == null) {
            throw new ApiException(400, "Nothing to update");
        }

        if (hasStatus) {
            String normalized = status.trim().toUpperCase();
            r.setStatus(normalized);
            if ("RESOLVED".equals(normalized) && r.getResolvedAt() == null) {
                r.setResolvedAt(Instant.now());
            }
        }
        if (hasPriority) {
            String p = priority.trim().toUpperCase();
            if (!List.of("LOW", "NORMAL", "HIGH", "URGENT").contains(p)) {
                throw new ApiException(400, "Invalid priority: " + priority
                        + ". Must be LOW, NORMAL, HIGH or URGENT");
            }
            r.setPriority(p);
        }
        if (assigneeName != null) {
            r.setAssigneeName(assigneeName.isBlank() ? null : assigneeName.trim());
        }
        if (boardOrder != null) {
            r.setBoardOrder(Math.max(0, boardOrder));
        }
        r.setUpdatedAt(Instant.now());
        maintenanceRepository.save(r);
        return RentDtos.MaintenanceRequest.from(r);
    }

    private ResolvedToken resolveToken(String token, boolean required) {
        var propOpt = propertyRepository.findByQrToken(token);
        if (propOpt.isPresent()) {
            return new ResolvedToken(propOpt.get(), null);
        }
        var unitOpt = unitRepository.findByQrToken(token);
        if (unitOpt.isPresent()) {
            RentUnit unit = unitOpt.get();
            return new ResolvedToken(unit.getProperty(), unit);
        }
        var tenantOpt = tenantRepository.findByPayToken(token);
        if (tenantOpt.isPresent()) {
            RentUnit unit = tenantOpt.get().getUnit();
            return new ResolvedToken(unit.getProperty(), unit);
        }
        if (required) {
            throw new ApiException(404, "Token not found");
        }
        return null;
    }

    private record ResolvedToken(RentProperty property, RentUnit unit) {}
}
