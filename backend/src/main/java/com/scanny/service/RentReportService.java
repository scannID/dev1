package com.scanny.service;

import com.scanny.dto.RentDtos;
import com.scanny.entity.RentAccount;
import com.scanny.entity.RentCharge;
import com.scanny.entity.RentPayment;
import com.scanny.entity.RentProperty;
import com.scanny.entity.RentUnit;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.RentChargeStatus;
import com.scanny.repository.RentChargeRepository;
import com.scanny.repository.RentDepositLedgerRepository;
import com.scanny.repository.RentLeaseRepository;
import com.scanny.repository.RentPaymentRepository;
import com.scanny.repository.RentPropertyAccessRepository;
import com.scanny.repository.RentUnitRepository;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-side rent analytics for managers: portfolio / property reports, monthly
 * statements and the collections (overdue chasing) worklist.
 */
@Service
public class RentReportService {

    private static final ZoneId KAMPALA = ZoneId.of("Africa/Kampala");
    /** Charge statuses that still owe money. */
    private static final List<RentChargeStatus> OPEN_STATUSES = List.of(
            RentChargeStatus.UNPAID, RentChargeStatus.PARTIAL, RentChargeStatus.OVERDUE);

    private final RentPropertyService propertyService;
    private final RentPropertyAccessRepository accessRepository;
    private final RentUnitRepository unitRepository;
    private final RentLeaseRepository leaseRepository;
    private final RentChargeRepository chargeRepository;
    private final RentPaymentRepository paymentRepository;
    private final RentDepositLedgerRepository depositLedgerRepository;
    private final AuditService auditService;

    public RentReportService(
            RentPropertyService propertyService,
            RentPropertyAccessRepository accessRepository,
            RentUnitRepository unitRepository,
            RentLeaseRepository leaseRepository,
            RentChargeRepository chargeRepository,
            RentPaymentRepository paymentRepository,
            RentDepositLedgerRepository depositLedgerRepository,
            AuditService auditService) {
        this.propertyService = propertyService;
        this.accessRepository = accessRepository;
        this.unitRepository = unitRepository;
        this.leaseRepository = leaseRepository;
        this.chargeRepository = chargeRepository;
        this.paymentRepository = paymentRepository;
        this.depositLedgerRepository = depositLedgerRepository;
        this.auditService = auditService;
    }

    // ── Rent book series ──────────────────────────────────────────────────────

    /**
     * Portfolio rent-book activity series: one point per month ending at
     * {@code period} (default: current month). Totals come from charges for
     * those period labels — never one point per property.
     */
    @Transactional(readOnly = true)
    public RentDtos.RentBookSeriesResponse getRentBookSeries(
            RentAccount account, String period, Integer months) {

        YearMonth end;
        try {
            end = (period == null || period.isBlank())
                    ? YearMonth.now(KAMPALA)
                    : YearMonth.parse(period.trim());
        } catch (java.time.format.DateTimeParseException e) {
            throw new ApiException(400, "Invalid period (expected YYYY-MM): " + period);
        }

        int span = months == null ? 12 : Math.min(24, Math.max(2, months));
        List<YearMonth> monthsList = new ArrayList<>(span);
        for (int i = span - 1; i >= 0; i--) {
            monthsList.add(end.minusMonths(i));
        }
        List<String> periodLabels = monthsList.stream().map(YearMonth::toString).toList();

        List<RentProperty> properties = resolveProperties(account, null);
        if (properties.isEmpty()) {
            return emptyRentBook(end.toString(), "UGX", monthsList);
        }

        Set<String> currencies = properties.stream()
                .map(RentProperty::getCurrency).collect(Collectors.toSet());
        String currency = currencies.size() == 1 ? currencies.iterator().next() : "MIXED";

        List<String> ids = properties.stream().map(RentProperty::getId).toList();
        List<RentCharge> charges = chargeRepository
                .findByPropertyIdsAndPeriodLabelsWithPayments(ids, periodLabels);

        Map<String, long[]> byPeriod = new LinkedHashMap<>();
        for (String label : periodLabels) {
            byPeriod.put(label, new long[] {0L, 0L, 0L}); // billed, cashCollected, arrears
        }
        for (RentCharge c : charges) {
            long[] row = byPeriod.get(c.getPeriodLabel());
            if (row == null) continue;
            long billed = c.getAmount();
            row[0] += billed;
            if (c.getStatus() == RentChargeStatus.OVERDUE) {
                row[2] += Math.max(0, billed - c.getPaidAmount());
            }
        }

        // Cash collected by when money was received (paidAt) — prepaid N months
        // at assignment all land in the month they were paid (N × rent, not 1 ×).
        Instant cashFrom = monthsList.get(0).atDay(1).atStartOfDay(KAMPALA).toInstant();
        Instant cashTo = end.plusMonths(1).atDay(1).atStartOfDay(KAMPALA).toInstant();
        List<RentPayment> cashPayments = paymentRepository
                .findCompletedByPropertyIdsAndPaidAtBetween(ids, cashFrom, cashTo);
        for (RentPayment p : cashPayments) {
            if (p.getPaidAt() == null) continue;
            String key = YearMonth.from(p.getPaidAt().atZone(KAMPALA).toLocalDate()).toString();
            long[] row = byPeriod.get(key);
            if (row == null) continue;
            row[1] += p.getAmount();
        }

        // Listed rent fallback ONLY for billed on the real current calendar month.
        // Never invent "collected" from monthly listed rent — that under-counts prepaid.
        YearMonth now = YearMonth.now(KAMPALA);
        long liveAll = 0;
        if (periodLabels.contains(now.toString())) {
            List<RentUnit> units = unitRepository.findByPropertyIdsWithTenants(ids);
            for (RentUnit u : units) {
                liveAll += u.getMonthlyAmount();
            }
        }

        // Occupied · Collected: prepaid months × rent on current leases ONLY.
        // Never use all-time payment sums — that skyrockets the card with history.
        long assignmentCollected = leaseRepository.sumAssignmentCollectedByPropertyIds(ids);

        // Deposits held = recorded deposit on current active/pending occupants only
        // (not the whole property ledger, which still holds vacated tenants' RECEIVED rows).
        long depositsHeld = leaseRepository.sumDepositsHeldByPropertyIds(ids);
        long depositsHeldCount = leaseRepository.countDepositsHeldByPropertyIds(ids);
        long depositsRefunded = depositLedgerRepository.sumRefundedByPropertyIds(ids);
        List<com.scanny.entity.RentDepositLedgerEntry> refundRows =
                depositLedgerRepository.findByPropertyIdInAndEntryTypeOrderByCreatedAtDesc(ids, "REFUND");
        long depositsRefundedCount = refundRows.size();
        Map<String, String> unitNumbers = unitRepository.findByPropertyIdsWithTenants(ids).stream()
                .collect(Collectors.toMap(RentUnit::getId, RentUnit::getUnitNumber, (a, b) -> a));
        List<RentDtos.DepositRefundDetail> recentRefunds = refundRows.stream()
                .limit(20)
                .map(e -> new RentDtos.DepositRefundDetail(
                        e.getId(), e.getPropertyId(), e.getUnitId(),
                        unitNumbers.getOrDefault(e.getUnitId(), e.getUnitId()),
                        e.getTenantId(),
                        e.getAmount(), e.getNote(), e.getCreatedAt(), e.getCreatedBy()))
                .toList();

        List<RentDtos.RentBookPoint> points = new ArrayList<>(span);
        for (YearMonth ym : monthsList) {
            String key = ym.toString();
            long[] row = byPeriod.get(key);
            long billed = row[0];
            long paid = row[1];
            long arrears = row[2];
            // Portfolio "All Units Rent" must stay listed book for the live month —
            // a single Dec charge of 650k must not replace ~85M listed rent.
            if (ym.equals(now) && liveAll > 0) {
                billed = Math.max(billed, liveAll);
            }
            long vacant = Math.max(0, billed - paid);
            points.add(new RentDtos.RentBookPoint(
                    key,
                    rentBookLabel(ym),
                    billed,
                    paid,
                    arrears,
                    vacant));
        }

        return new RentDtos.RentBookSeriesResponse(
                end.toString(), currency, points,
                assignmentCollected, depositsHeld, depositsHeldCount, depositsRefunded,
                depositsRefundedCount, recentRefunds);
    }

    private static RentDtos.RentBookSeriesResponse emptyRentBook(
            String period, String currency, List<YearMonth> monthsList) {
        List<RentDtos.RentBookPoint> points = monthsList.stream()
                .map(ym -> new RentDtos.RentBookPoint(
                        ym.toString(), rentBookLabel(ym), 0, 0, 0, 0))
                .toList();
        return new RentDtos.RentBookSeriesResponse(
                period, currency, points, 0L, 0L, 0L, 0L, 0L, List.of());
    }

    private static String rentBookLabel(YearMonth ym) {
        String[] shortMonths = {
                "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        };
        return shortMonths[ym.getMonthValue() - 1] + " " + String.valueOf(ym.getYear()).substring(2);
    }

    // ── Reports ───────────────────────────────────────────────────────────────

    /**
     * Aggregates for one property ({@code propertyId} given) or for every property
     * the account can access.
     */
    @Transactional(readOnly = true)
    public RentDtos.ReportsResponse getReport(RentAccount account, String propertyId) {
        List<RentProperty> properties = resolveProperties(account, propertyId);
        String scopedId = (propertyId != null && !propertyId.isBlank()) ? propertyId.trim() : null;

        if (properties.isEmpty()) {
            Map<String, Long> empty = emptyBuckets();
            return new RentDtos.ReportsResponse(
                    scopedId, 0, "UGX", 0.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, empty);
        }

        List<String> ids = properties.stream().map(RentProperty::getId).toList();
        Set<String> currencies = properties.stream()
                .map(RentProperty::getCurrency).collect(Collectors.toSet());
        String currency = currencies.size() == 1 ? currencies.iterator().next() : "MIXED";

        // Occupancy
        List<RentUnit> units = unitRepository.findByPropertyIdsWithTenants(ids);
        long totalUnits = units.size();
        long occupied = units.stream().filter(u -> u.getActiveTenant() != null).count();
        double occupancyPct = totalUnits == 0
                ? 0.0 : Math.round(occupied * 1000.0 / totalUnits) / 10.0;

        long activeLeases = leaseRepository.countActiveByPropertyIds(ids);

        // Collected this calendar month (Kampala)
        YearMonth month = YearMonth.now(KAMPALA);
        Instant from = month.atDay(1).atStartOfDay(KAMPALA).toInstant();
        Instant to = month.plusMonths(1).atDay(1).atStartOfDay(KAMPALA).toInstant();
        long collected = paymentRepository.sumCollectedByPropertyIdsBetween(ids, from, to);

        // Open charges → unpaid / overdue / aging
        LocalDate today = LocalDate.now(KAMPALA);
        List<RentCharge> open = chargeRepository.findByPropertyIdsAndStatusIn(ids, OPEN_STATUSES);
        long unpaidCount = open.size();
        long overdueCount = 0;
        long overdueAmount = 0;
        Map<String, Long> aging = emptyBuckets();
        for (RentCharge c : open) {
            long daysPastDue = ChronoUnit.DAYS.between(c.getDueDate(), today);
            if (daysPastDue <= 0) continue;
            long outstanding = c.getOutstandingAmount();
            overdueCount++;
            overdueAmount += outstanding;
            aging.merge(bucketFor(daysPastDue), outstanding, Long::sum);
        }

        long depositsHeld = depositLedgerRepository.sumHeldByPropertyIds(ids);

        return new RentDtos.ReportsResponse(
                scopedId, properties.size(), currency, occupancyPct,
                totalUnits, occupied, totalUnits - occupied, activeLeases,
                collected, overdueAmount, unpaidCount, overdueCount, depositsHeld, aging);
    }

    private static Map<String, Long> emptyBuckets() {
        Map<String, Long> buckets = new LinkedHashMap<>();
        buckets.put("0_30", 0L);
        buckets.put("31_60", 0L);
        buckets.put("61_plus", 0L);
        return buckets;
    }

    private static String bucketFor(long daysPastDue) {
        if (daysPastDue <= 30) return "0_30";
        if (daysPastDue <= 60) return "31_60";
        return "61_plus";
    }

    // ── Statement ─────────────────────────────────────────────────────────────

    /**
     * Monthly statement for a property: charges due in the month plus payments
     * received in the month, as flat rows the frontend can render to PDF.
     */
    @Transactional(readOnly = true)
    public RentDtos.StatementResponse getStatement(RentAccount account, String propertyId, String period) {
        RentProperty property = propertyService.requireProperty(propertyId);
        propertyService.requireAnyAccess(account, property);

        YearMonth month;
        try {
            month = (period == null || period.isBlank()) ? YearMonth.now(KAMPALA) : YearMonth.parse(period.trim());
        } catch (java.time.format.DateTimeParseException e) {
            throw new ApiException(400, "Invalid period (expected YYYY-MM): " + period);
        }
        ZoneId zone = zoneOf(property);
        Instant from = month.atDay(1).atStartOfDay(zone).toInstant();
        Instant to = month.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();

        List<RentCharge> charges = chargeRepository.findByPropertyIdAndDueDateBetween(
                propertyId, month.atDay(1), month.atEndOfMonth());
        List<RentPayment> payments = paymentRepository.findCompletedByPropertyIdAndPaidAtBetween(
                propertyId, from, to);

        List<RentDtos.StatementRow> rows = new ArrayList<>();
        long totalCharged = 0;
        long totalPaid = 0;

        for (RentCharge c : charges) {
            boolean waived = c.getStatus() == RentChargeStatus.WAIVED;
            long debit = waived ? 0 : c.getAmount();
            totalCharged += debit;
            String description = c.getLabel() != null && !c.getLabel().isBlank()
                    ? c.getLabel()
                    : ("RENT".equals(c.getChargeType()) ? "Rent " : c.getChargeType() + " ") + c.getPeriodLabel();
            rows.add(new RentDtos.StatementRow(
                    c.getDueDate(), "CHARGE",
                    c.getUnit().getUnitNumber(), c.getTenant().getName(),
                    description, debit, 0, null, c.getStatus().name(), c.getId()));
        }
        for (RentPayment p : payments) {
            RentCharge c = p.getCharge();
            totalPaid += p.getAmount();
            LocalDate date = p.getPaidAt() != null
                    ? p.getPaidAt().atZone(zone).toLocalDate() : month.atDay(1);
            rows.add(new RentDtos.StatementRow(
                    date, "PAYMENT",
                    c.getUnit().getUnitNumber(), c.getTenant().getName(),
                    "Payment (" + p.getPaymentMethod().name() + ") for " + c.getPeriodLabel(),
                    0, p.getAmount(), p.getTransactionRef(), p.getStatus().name(), c.getId()));
        }
        rows.sort(Comparator.comparing(RentDtos.StatementRow::date)
                .thenComparing(RentDtos.StatementRow::type)); // CHARGE before PAYMENT on the same day

        return new RentDtos.StatementResponse(
                property.getId(), property.getName(), month.toString(), property.getCurrency(),
                Instant.now(), totalCharged, totalPaid, totalCharged - totalPaid, rows);
    }

    // ── Collections ───────────────────────────────────────────────────────────

    /**
     * Charges that are past their due date and still UNPAID / PARTIAL / OVERDUE,
     * most overdue first. Scoped to one property or every property the account can see.
     */
    @Transactional(readOnly = true)
    public List<RentDtos.CollectionItem> listCollections(RentAccount account, String propertyId) {
        List<RentProperty> properties = resolveProperties(account, propertyId);
        if (properties.isEmpty()) return List.of();

        List<String> ids = properties.stream().map(RentProperty::getId).toList();
        LocalDate today = LocalDate.now(KAMPALA);

        return chargeRepository.findByPropertyIdsAndStatusIn(ids, OPEN_STATUSES).stream()
                .filter(c -> c.getDueDate().isBefore(today))
                .map(c -> RentDtos.CollectionItem.from(c, ChronoUnit.DAYS.between(c.getDueDate(), today)))
                .sorted(Comparator.comparingLong(RentDtos.CollectionItem::daysPastDue).reversed()
                        .thenComparing(RentDtos.CollectionItem::chargeId))
                .toList();
    }

    /** Marks a charge as "contacted now" and optionally stores a collections note. */
    @Transactional
    public RentDtos.CollectionItem touchCollection(
            RentAccount account, String propertyId, Long chargeId, String note) {

        RentProperty property = propertyService.requireProperty(propertyId);
        propertyService.requireManagerAccess(account, property);

        RentCharge charge = chargeRepository.findByIdWithDetails(chargeId)
                .orElseThrow(() -> new ApiException(404, "Charge not found: " + chargeId));
        if (!charge.getUnit().getProperty().getId().equals(propertyId)) {
            throw new ApiException(403, "Charge does not belong to this property");
        }

        charge.setLastContactedAt(Instant.now());
        if (note != null) {
            charge.setCollectionsNote(note.isBlank() ? null : note.trim());
        }
        charge.setUpdatedAt(Instant.now());
        chargeRepository.save(charge);

        auditService.success("RENT_COLLECTIONS_TOUCH", "rent_charge", String.valueOf(chargeId),
                Map.of("propertyId", propertyId, "by", account.getEmail()));

        long days = Math.max(0, ChronoUnit.DAYS.between(charge.getDueDate(), LocalDate.now(KAMPALA)));
        return RentDtos.CollectionItem.from(charge, days);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /** The single requested property (access-checked) or all properties the account can access. */
    private List<RentProperty> resolveProperties(RentAccount account, String propertyId) {
        if (propertyId != null && !propertyId.isBlank()) {
            RentProperty property = propertyService.requireProperty(propertyId.trim());
            propertyService.requireAnyAccess(account, property);
            return List.of(property);
        }
        return accessRepository.findByAccount_Id(account.getId()).stream()
                .map(a -> a.getProperty())
                .distinct()
                .toList();
    }

    private static ZoneId zoneOf(RentProperty property) {
        try {
            return property.getTimezone() != null ? ZoneId.of(property.getTimezone()) : KAMPALA;
        } catch (DateTimeException e) {
            return KAMPALA;
        }
    }
}
