package com.scanny.config;

import com.scanny.entity.RentAccount;
import com.scanny.entity.RentCharge;
import com.scanny.entity.RentPayment;
import com.scanny.entity.RentProperty;
import com.scanny.entity.RentPropertyAccess;
import com.scanny.entity.RentTenant;
import com.scanny.entity.RentUnit;
import com.scanny.model.enums.PropertyAccessRole;
import com.scanny.model.enums.RentChargeStatus;
import com.scanny.model.enums.RentPaymentMethod;
import com.scanny.model.enums.RentPaymentStatus;
import com.scanny.repository.RentAccountRepository;
import com.scanny.repository.RentChargeRepository;
import com.scanny.repository.RentPaymentRepository;
import com.scanny.repository.RentPropertyAccessRepository;
import com.scanny.repository.RentPropertyRepository;
import com.scanny.repository.RentTenantRepository;
import com.scanny.repository.RentUnitRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * H2-only bulk seed: a second property company with 520+ units, mixed occupancy,
 * and current-period charges covering paid / due / overdue / partial for E2E testing.
 *
 * <p>Login: {@code lakeview@scanny.local} / {@code Lakeview@2026!}
 * (also granted to {@code rentmanager@scanny.local}).
 */
@Component
@Profile("h2")
@Order(40)
public class DevRentBulkSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevRentBulkSeedRunner.class);

    public static final String ACCOUNT_ID = "RP-BULK-ACCT-LAKEVIEW";
    public static final String PROPERTY_ID = "RP-BULK-PROP-LAKEVIEW";
    public static final String ACCOUNT_EMAIL = "lakeview@scanny.local";
    public static final int UNIT_COUNT = 520; // 26 floors × 20 units

    private static final String[] FIRST = {
            "Amina", "Brian", "Carol", "Daniel", "Esther", "Francis", "Grace", "Hassan",
            "Irene", "Joseph", "Karen", "Louis", "Mary", "Nathan", "Olivia", "Peter",
            "Queen", "Ronald", "Sarah", "Thomas", "Ursula", "Victor", "Winnie", "Xavier",
            "Yvonne", "Zainab", "Allan", "Betty", "Charles", "Diana"
    };
    private static final String[] LAST = {
            "Namukasa", "Okello", "Nambi", "Ssemakula", "Achieng", "Mugisha", "Nakato",
            "Opio", "Kato", "Nabirye", "Waiswa", "Akello", "Tumusiime", "Nalwoga",
            "Kintu", "Atim", "Omara", "Namatovu", "Egau", "Mukasa"
    };

    private final RentAccountRepository accountRepository;
    private final RentPropertyRepository propertyRepository;
    private final RentPropertyAccessRepository accessRepository;
    private final RentUnitRepository unitRepository;
    private final RentTenantRepository tenantRepository;
    private final RentChargeRepository chargeRepository;
    private final RentPaymentRepository paymentRepository;

    public DevRentBulkSeedRunner(
            RentAccountRepository accountRepository,
            RentPropertyRepository propertyRepository,
            RentPropertyAccessRepository accessRepository,
            RentUnitRepository unitRepository,
            RentTenantRepository tenantRepository,
            RentChargeRepository chargeRepository,
            RentPaymentRepository paymentRepository) {
        this.accountRepository = accountRepository;
        this.propertyRepository = propertyRepository;
        this.accessRepository = accessRepository;
        this.unitRepository = unitRepository;
        this.tenantRepository = tenantRepository;
        this.chargeRepository = chargeRepository;
        this.paymentRepository = paymentRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (propertyRepository.existsById(PROPERTY_ID)) {
            log.info("[DevRentBulkSeed] {} already present — skip", PROPERTY_ID);
            return;
        }

        long started = System.currentTimeMillis();
        log.info("[DevRentBulkSeed] Seeding Lakeview Towers ({} units)…", UNIT_COUNT);

        RentAccount company = ensureCompanyAccount();
        RentProperty property = createProperty(company);
        grantAccess(company, property, PropertyAccessRole.OWNER_MANAGER);

        accountRepository.findByEmail("rentmanager@scanny.local").ifPresent(mgr ->
                grantAccess(mgr, property, PropertyAccessRole.MANAGER));

        YearMonth current = YearMonth.now();
        String period = current.toString();
        LocalDate today = LocalDate.now();

        int occupied = 0;
        int vacant = 0;
        int paid = 0;
        int due = 0;
        int overdue = 0;
        int partial = 0;

        List<RentUnit> unitBatch = new ArrayList<>(50);
        List<RentTenant> tenantBatch = new ArrayList<>(50);
        List<RentCharge> chargeBatch = new ArrayList<>(50);
        List<RentPayment> paymentBatch = new ArrayList<>(50);

        for (int i = 1; i <= UNIT_COUNT; i++) {
            int floor = ((i - 1) / 20) + 1;
            int unitOnFloor = ((i - 1) % 20) + 1;
            String unitNumber = floor + String.format("%02d", unitOnFloor);
            long monthly = 350_000L + (floor * 15_000L) + (unitOnFloor * 1_000L);

            RentUnit unit = new RentUnit();
            unit.setId(String.format("RU-BULK-LV-%04d", i));
            unit.setProperty(property);
            unit.setUnitNumber(unitNumber);
            unit.setFloor("Floor " + floor);
            unit.setMonthlyAmount(monthly);
            unit.setDepositAmount(monthly * 2);
            unit.setQrToken("BULKQRLV" + String.format("%04d", i));
            unit.setDueDayOfMonth(5);
            unit.setGracePeriodDays(3);
            unit.setBedrooms(unitOnFloor <= 10 ? 1 : 2);
            unit.setBathrooms(1);
            unit.setAmenities("WiFi, Water, Parking");
            unit.setCreatedAt(Instant.now());
            unit.setCreatedBy("bulk-seed");
            unitBatch.add(unit);

            boolean isVacant = (i % 8 == 0);
            if (isVacant) {
                vacant++;
            } else {
                occupied++;
                RentTenant tenant = new RentTenant();
                tenant.setId(String.format("RT-BULK-LV-%04d", i));
                tenant.setUnit(unit);
                String name = FIRST[i % FIRST.length] + " " + LAST[i % LAST.length];
                tenant.setName(name);
                tenant.setPhone(String.format("07%08d", 10000000 + i));
                tenant.setEmail(name.toLowerCase(Locale.ROOT).replace(' ', '.') + i + "@example.com");
                tenant.setMoveInDate(today.minusMonths(3 + (i % 18)));
                tenant.setLeaseEnd(today.plusMonths(6 + (i % 12)));
                tenant.setActive(true);
                tenant.setPayToken("BULKPAYLV" + String.format("%04d", i));
                tenant.setCreatedAt(Instant.now());
                tenant.setCreatedBy("bulk-seed");
                tenantBatch.add(tenant);

                // Mix of payment states for current period
                int bucket = i % 5;
                RentCharge charge = new RentCharge();
                charge.setTenant(tenant);
                charge.setUnit(unit);
                charge.setAmount(monthly);
                charge.setCurrency("UGX");
                charge.setPeriodLabel(period);
                charge.setChargeType("RENT");
                charge.setCreatedAt(Instant.now());
                charge.setCreatedBy("bulk-seed");

                switch (bucket) {
                    case 0 -> { // paid
                        charge.setDueDate(current.atDay(Math.min(5, current.lengthOfMonth())));
                        charge.setStatus(RentChargeStatus.PAID);
                        chargeBatch.add(charge);
                        paymentBatch.add(fullPayment(charge, monthly, "BULKPAID-" + i));
                        paid++;
                    }
                    case 1 -> { // due / unpaid (current, not yet overdue)
                        charge.setDueDate(today.plusDays(3 + (i % 10)));
                        charge.setStatus(RentChargeStatus.UNPAID);
                        chargeBatch.add(charge);
                        due++;
                    }
                    case 2 -> { // defaulter / overdue
                        charge.setDueDate(today.minusDays(10 + (i % 20)));
                        charge.setStatus(RentChargeStatus.OVERDUE);
                        chargeBatch.add(charge);
                        overdue++;
                    }
                    case 3 -> { // partial
                        charge.setDueDate(current.atDay(Math.min(5, current.lengthOfMonth())));
                        charge.setStatus(RentChargeStatus.PARTIAL);
                        chargeBatch.add(charge);
                        long half = Math.max(50_000L, monthly / 2);
                        paymentBatch.add(fullPayment(charge, half, "BULKPART-" + i));
                        partial++;
                    }
                    default -> { // chronic overdue + prior month
                        charge.setDueDate(today.minusDays(25));
                        charge.setStatus(RentChargeStatus.OVERDUE);
                        chargeBatch.add(charge);
                        overdue++;

                        YearMonth prior = current.minusMonths(1);
                        RentCharge priorCharge = new RentCharge();
                        priorCharge.setTenant(tenant);
                        priorCharge.setUnit(unit);
                        priorCharge.setAmount(monthly);
                        priorCharge.setCurrency("UGX");
                        priorCharge.setPeriodLabel(prior.toString());
                        priorCharge.setDueDate(prior.atDay(Math.min(5, prior.lengthOfMonth())));
                        priorCharge.setStatus(RentChargeStatus.OVERDUE);
                        priorCharge.setChargeType("RENT");
                        priorCharge.setCreatedAt(Instant.now());
                        priorCharge.setCreatedBy("bulk-seed");
                        chargeBatch.add(priorCharge);
                    }
                }
            }

            if (unitBatch.size() >= 50 || i == UNIT_COUNT) {
                unitRepository.saveAll(unitBatch);
                tenantRepository.saveAll(tenantBatch);
                chargeRepository.saveAll(chargeBatch);
                paymentRepository.saveAll(paymentBatch);
                unitBatch.clear();
                tenantBatch.clear();
                chargeBatch.clear();
                paymentBatch.clear();
            }
        }

        long ms = System.currentTimeMillis() - started;
        log.info(
                "[DevRentBulkSeed] Done in {}ms — units={} occupied={} vacant={} paid={} due={} overdue={} partial={}. Login: {} / Lakeview@2026!",
                ms, UNIT_COUNT, occupied, vacant, paid, due, overdue, partial, ACCOUNT_EMAIL);
    }

    private RentAccount ensureCompanyAccount() {
        return accountRepository.findByEmail(ACCOUNT_EMAIL).orElseGet(() -> {
            RentAccount a = new RentAccount();
            a.setId(ACCOUNT_ID);
            a.setName("Lakeview Property Company");
            a.setEmail(ACCOUNT_EMAIL);
            a.setPhone("0772000500");
            a.setContactName("Amina Lakeview");
            a.setBusinessRegistrationNumber("BRN-LAKEVIEW-500");
            a.setNationalIdNumber("CM90012LAKEVIEW");
            a.setBusinessAddress("Plot 500, Yusuf Lule Road");
            a.setCity("Kampala");
            a.setPayoutType("MOBILE_MONEY");
            a.setMomoProvider("MTN");
            a.setMomoNumber("0772000500");
            a.setMomoAccountName("Lakeview Property Company");
            a.setCommissionPercent(15);
            a.setAccessKey("RAK-BULKLAKEVIEW01");
            a.setCreatedAt(Instant.now());
            a.setCreatedBy("bulk-seed");
            return accountRepository.save(a);
        });
    }

    private RentProperty createProperty(RentAccount company) {
        RentProperty p = new RentProperty();
        p.setId(PROPERTY_ID);
        p.setName("Lakeview Towers");
        p.setAddress("Plot 500, Yusuf Lule Road");
        p.setCity("Kampala");
        p.setOwnerName("Lakeview Property Company");
        p.setOwnerMomo("0772000500");
        p.setOwnerAccount(company);
        p.setCurrency("UGX");
        p.setTimezone("Africa/Kampala");
        p.setPartialPaymentAllowed(true);
        p.setMinPaymentAmount(50_000);
        p.setQrToken("BULKQRPROP-LAKEVIEW-TOWERS");
        p.setGracePeriodDays(3);
        p.setOverdueAfterDays(7);
        p.setCreatedAt(Instant.now());
        p.setCreatedBy("bulk-seed");
        return propertyRepository.save(p);
    }

    private void grantAccess(RentAccount account, RentProperty property, PropertyAccessRole role) {
        if (accessRepository.existsByAccount_IdAndProperty_Id(account.getId(), property.getId())) {
            return;
        }
        RentPropertyAccess access = new RentPropertyAccess();
        access.setAccount(account);
        access.setProperty(property);
        access.setRole(role);
        access.setGrantedAt(Instant.now());
        access.setGrantedBy(account);
        accessRepository.save(access);
    }

    private static RentPayment fullPayment(RentCharge charge, long amount, String ref) {
        RentPayment p = new RentPayment();
        p.setCharge(charge);
        p.setTransactionRef(ref + "-" + UUID.randomUUID().toString().substring(0, 8));
        p.setAmount(amount);
        p.setCurrency("UGX");
        p.setPaymentMethod(RentPaymentMethod.MOMO);
        p.setStatus(RentPaymentStatus.Completed);
        p.setPaidAt(Instant.now());
        p.setRecordedBy("bulk-seed");
        p.setCreatedAt(Instant.now());
        p.setCreatedBy("bulk-seed");
        return p;
    }
}
