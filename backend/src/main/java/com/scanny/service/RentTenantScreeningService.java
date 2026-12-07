package com.scanny.service;

import com.scanny.dto.RentDtos;
import com.scanny.entity.RentAccount;
import com.scanny.entity.RentCharge;
import com.scanny.entity.RentLease;
import com.scanny.entity.RentProperty;
import com.scanny.entity.RentPropertyAccess;
import com.scanny.entity.RentTenant;
import com.scanny.entity.RentUnit;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.RentChargeStatus;
import com.scanny.model.enums.RentPermission;
import com.scanny.repository.RentChargeRepository;
import com.scanny.repository.RentLeaseRepository;
import com.scanny.repository.RentPropertyAccessRepository;
import com.scanny.repository.RentTenantRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Looks up a prospective tenant by NIN and returns their history from the last
 * property they rented on the platform.
 */
@Service
public class RentTenantScreeningService {

    private final RentTenantRepository tenantRepository;
    private final RentChargeRepository chargeRepository;
    private final RentLeaseRepository leaseRepository;
    private final RentPropertyAccessRepository accessRepository;
    private final RentPropertyService propertyService;

    public RentTenantScreeningService(
            RentTenantRepository tenantRepository,
            RentChargeRepository chargeRepository,
            RentLeaseRepository leaseRepository,
            RentPropertyAccessRepository accessRepository,
            RentPropertyService propertyService) {
        this.tenantRepository = tenantRepository;
        this.chargeRepository = chargeRepository;
        this.leaseRepository = leaseRepository;
        this.accessRepository = accessRepository;
        this.propertyService = propertyService;
    }

    @Transactional(readOnly = true)
    public RentDtos.TenantScreeningResponse screen(RentAccount account, RentDtos.TenantScreeningRequest request) {
        requireScreeningAccess(account, request.propertyId());
        String nin = normalizeNin(request.nin());
        if (nin.length() < 5) {
            throw new ApiException(400, "Enter a NIN of at least 5 characters.");
        }

        List<RentTenant> stays = new ArrayList<>(tenantRepository.findByNormalizedNationalId(nin));
        if (stays.isEmpty()) {
            return empty(nin, "No previous tenancy found for this NIN.");
        }

        stays.sort(lastStayFirst());
        RentTenant last = stays.get(0);
        RentUnit unit = last.getUnit();
        RentProperty property = unit.getProperty();

        List<RentCharge> charges = new ArrayList<>(chargeRepository.findByTenantIdWithPayments(last.getId()));
        charges.sort(Comparator.comparing(RentCharge::getDueDate, Comparator.nullsLast(Comparator.naturalOrder())).reversed());

        int paid = 0;
        int overdue = 0;
        int unpaid = 0;
        long outstanding = 0;
        List<RentDtos.TenantScreeningCharge> chargeRows = new ArrayList<>();
        for (RentCharge charge : charges) {
            RentChargeStatus status = charge.getStatus();
            if (status == RentChargeStatus.PAID || status == RentChargeStatus.WAIVED) {
                paid++;
            } else if (status == RentChargeStatus.OVERDUE) {
                overdue++;
            } else {
                unpaid++;
            }
            outstanding += charge.getOutstandingAmount();
            chargeRows.add(new RentDtos.TenantScreeningCharge(
                    charge.getPeriodLabel(),
                    charge.getDueDate(),
                    charge.getAmount(),
                    charge.getPaidAmount(),
                    charge.getOutstandingAmount(),
                    status.name(),
                    charge.getChargeType(),
                    charge.getLabel()));
        }

        RentLease lease = leaseRepository.findByTenant_IdOrderByActivationDateDesc(last.getId())
                .stream()
                .findFirst()
                .orElse(null);
        Long monthly = lease != null ? lease.getMonthlyAmountSnapshot() : unit.getMonthlyAmount();
        String currency = lease != null && lease.getCurrency() != null
                ? lease.getCurrency()
                : (property.getCurrency() != null ? property.getCurrency() : "UGX");
        LocalDate leaseEnd = lease != null ? lease.getLeaseEnd() : last.getLeaseEnd();
        String leaseStatus = lease != null ? lease.getStatus().name() : null;

        String message = stays.size() == 1
                ? "Last property history for this NIN."
                : "Last property history for this NIN. " + (stays.size() - 1) + " earlier stay(s) on file.";

        return new RentDtos.TenantScreeningResponse(
                true,
                nin,
                message,
                stays.size(),
                last.getName(),
                last.getPhone(),
                last.getEmail(),
                last.isActive(),
                property.getId(),
                property.getName(),
                property.getCity(),
                unit.getUnitNumber(),
                last.getMoveInDate(),
                leaseEnd,
                leaseStatus,
                monthly,
                currency,
                paid,
                overdue,
                unpaid,
                outstanding,
                chargeRows);
    }

    static String normalizeNin(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[\\s\\-]", "").toUpperCase(Locale.ROOT);
    }

    private void requireScreeningAccess(RentAccount account, String propertyId) {
        if (propertyId != null && !propertyId.isBlank()) {
            RentProperty property = propertyService.requireProperty(propertyId);
            requireTenantView(account, property.getId());
            return;
        }
        boolean allowed = accessRepository.findByAccount_Id(account.getId()).stream()
                .anyMatch(access -> RentDtos.PropertyAccessResponse.effectivePermissions(access)
                        .contains(RentPermission.VIEW_TENANTS.name()));
        if (!allowed) {
            throw new ApiException(403, "Tenant screening needs Tenants access on a property");
        }
    }

    private void requireTenantView(RentAccount account, String propertyId) {
        RentPropertyAccess access = accessRepository
                .findByAccount_IdAndProperty_Id(account.getId(), propertyId)
                .orElseThrow(() -> new ApiException(403, "You do not have access to this property"));
        if (!RentDtos.PropertyAccessResponse.effectivePermissions(access).contains(RentPermission.VIEW_TENANTS.name())) {
            throw new ApiException(403, "Tenant screening needs Tenants access on this property");
        }
    }

    private static Comparator<RentTenant> lastStayFirst() {
        return Comparator
                .comparing(RentTenant::getMoveInDate, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(RentTenant::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(RentTenant::isActive)
                .reversed();
    }

    private static RentDtos.TenantScreeningResponse empty(String nin, String message) {
        return new RentDtos.TenantScreeningResponse(
                false, nin, message, 0,
                null, null, null, null,
                null, null, null, null,
                null, null, null, null, null,
                0, 0, 0, 0,
                List.of());
    }
}
