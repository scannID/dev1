package com.scanny.accounting;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Local/dev helper that posts realistic stub payment events through
 * {@link PostingService} so the admin ledger can be exercised without
 * running live MoMo / rent / ticket checkouts.
 *
 * <p>Enabled only when {@code scanny.accounting.allow-stub-payments=true}
 * (on by default for the {@code h2} profile).
 */
@Service
public class StubAccountingPaymentsService {

    private static final Logger log = LoggerFactory.getLogger(StubAccountingPaymentsService.class);

    private final PostingService postingService;

    public StubAccountingPaymentsService(PostingService postingService) {
        this.postingService = postingService;
    }

    public record StubResult(String scenario, String eventId, String eventType, String status, String detail) {}

    /**
     * Posts a learning pack of stub payments covering restaurants and rent.
     * Ticketing stubs are omitted while the ticketing module is chilled.
     */
    public List<StubResult> postDemoPack() {
        List<StubResult> results = new ArrayList<>();
        results.add(postRestaurantMomo());
        results.add(postRestaurantCash());
        results.addAll(postRentCycle());
        return results;
    }

    public StubResult postRestaurantMomo() {
        String id = "stub-order-momo-" + shortId();
        long gross = 25_000L;
        long commission = 2_500L;
        long merchantNet = gross - commission;
        AccountingEvent event = new AccountingEvent(
                "ORDER_PAID:" + id,
                "ORDER_PAID",
                "RESTAURANTS",
                id,
                gross, commission, merchantNet,
                0L, 0L, 0L,
                "stub-merchant-samantha",
                null, null, null,
                "MOMO",
                "Stub MoMo restaurant order (IFRS principal)",
                Map.of(
                        "order_total_ugx", gross,
                        "merchant_net_ugx", merchantNet
                )
        );
        return post("restaurant-momo", event);
    }

    public StubResult postRestaurantCash() {
        String id = "stub-order-cash-" + shortId();
        long gross = 18_000L;
        long commission = 1_800L;
        long merchantNet = gross - commission;
        AccountingEvent event = new AccountingEvent(
                "ORDER_PAID_CASH:" + id,
                "ORDER_PAID_CASH",
                "RESTAURANTS",
                id,
                gross, commission, merchantNet,
                0L, 0L, 0L,
                "stub-merchant-lolo",
                null, null, null,
                "CASH",
                "Stub cash restaurant order (IFRS principal)",
                Map.of(
                        "order_total_ugx", gross,
                        "merchant_net_ugx", merchantNet
                )
        );
        return post("restaurant-cash", event);
    }

    /** Invoice then payment — matches real rent posting sequence. */
    public List<StubResult> postRentCycle() {
        String chargeId = "stub-rent-charge-" + shortId();
        long rent = 450_000L;
        long platformFee = 13_500L;

        AccountingEvent invoice = new AccountingEvent(
                "RENT_INVOICE:" + chargeId,
                "RENT_INVOICE_ISSUED",
                "RENT",
                chargeId,
                rent, 0L, 0L,
                0L, 0L, 0L,
                null,
                "stub-property-1",
                "stub-tenant-1",
                null,
                null,
                "Stub rent invoice issued",
                null
        );

        AccountingEvent payment = new AccountingEvent(
                "RENT_PAYMENT:" + chargeId,
                "RENT_PAYMENT_RECEIVED",
                "RENT",
                chargeId,
                rent, platformFee, rent - platformFee,
                0L, 0L, 0L,
                null,
                "stub-property-1",
                "stub-tenant-1",
                null,
                "MOMO",
                "Stub rent payment received",
                null
        );

        return List.of(post("rent-invoice", invoice), post("rent-payment", payment));
    }

    /** Ticket sale then event completion — deferred → organiser payable. */
    public List<StubResult> postTicketCycle() {
        String ticketId = "stub-ticket-" + shortId();
        long gross = 40_000L;
        long commission = 4_000L;
        long organiser = gross - commission;

        AccountingEvent sold = new AccountingEvent(
                "TICKET_SOLD:" + ticketId,
                "TICKET_SOLD",
                "TICKETING",
                ticketId,
                gross, commission, organiser,
                0L, 0L, 0L,
                null, null, null,
                "stub-event-1",
                "MOMO",
                "Stub ticket sold (deferred revenue)",
                null
        );

        AccountingEvent completed = new AccountingEvent(
                "EVENT_COMPLETED:" + ticketId,
                "EVENT_COMPLETED",
                "TICKETING",
                ticketId,
                gross, commission, organiser,
                0L, 0L, 0L,
                null, null, null,
                "stub-event-1",
                null,
                "Stub event completed — recognise deferred",
                null
        );

        return List.of(post("ticket-sold", sold), post("event-completed", completed));
    }

    private StubResult post(String scenario, AccountingEvent event) {
        try {
            postingService.post(event);
            log.info("[AccountingStub] posted scenario={} eventId={}", scenario, event.eventId());
            return new StubResult(scenario, event.eventId(), event.eventType(), "POSTED", event.description());
        } catch (Exception e) {
            log.warn("[AccountingStub] failed scenario={} eventId={}: {}", scenario, event.eventId(), e.getMessage());
            try {
                postingService.recordFailure(event, e.getMessage(), "{}");
            } catch (Exception ignored) {
                // best-effort DLQ
            }
            return new StubResult(scenario, event.eventId(), event.eventType(), "FAILED", e.getMessage());
        }
    }

    private static String shortId() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
