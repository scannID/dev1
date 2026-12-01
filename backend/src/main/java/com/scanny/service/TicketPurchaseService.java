package com.scanny.service;

import static com.scanny.service.ticket.TicketAccessTokens.shortCodeForTicketId;
import static com.scanny.service.ticket.TicketInputValidation.optionalEmail;
import static com.scanny.service.ticket.TicketInputValidation.requirePhone;
import static com.scanny.service.ticket.TicketInputValidation.requireText;
import static com.scanny.service.ticket.TicketMetadataParser.stringMeta;

import com.scanny.accounting.AccountingEvent;
import com.scanny.accounting.AccountingEventPublisher;
import com.scanny.dto.PublicTicketDtos;
import com.scanny.dto.TicketDtos;
import com.scanny.dto.TicketResponse;
import com.scanny.entity.Ticket;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.PaymentStatus;
import com.scanny.model.enums.TicketStatus;
import com.scanny.payment.PaymentIntentStatus;
import com.scanny.repository.TicketRepository;
import com.scanny.service.ticket.TicketAccessTokens;
import com.scanny.service.ticket.TicketEventResolver;
import com.scanny.service.ticket.TicketGateQueryService;
import com.scanny.service.ticket.TicketInventoryService;
import com.scanny.service.ticket.TicketMetadataParser;
import com.scanny.service.ticket.TicketQueueService;
import com.scanny.service.ticket.TicketTransferService;
import com.scanny.service.ticket.TicketWhatsAppDelivery;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Public ticket purchase facade. Owns transaction boundaries and the public API;
 * cohesive logic lives in collaborators under {@code com.scanny.service.ticket}.
 */
@Service
public class TicketPurchaseService {

    private static final int SERVICE_FEE_PER_TRANSACTION = 700;

    // Accounting: platform commission per ticket, sourced from config.
    // Defaults to SERVICE_FEE_PER_TRANSACTION but overridable without a redeploy.
    @Value("${scanny.tickets.platform-commission-ugx:700}")
    private long platformCommissionUgx;

    @Value("${scanny.scan-base-url:https://scanny.app}")
    private String customerUrl;

    private final TicketRepository ticketRepository;
    private final TicketService ticketService;
    private final Environment environment;
    private final long holdTtlMinutes;
    private final TicketWaitlistService ticketWaitlistService;
    private final AccountingEventPublisher accountingEventPublisher;

    private final TicketInventoryService inventoryService;
    private final TicketAccessTokens accessTokens;
    private final TicketMetadataParser metadataParser;
    private final TicketEventResolver eventResolver;
    private final TicketQueueService queueService;
    private final TicketTransferService transferService;
    private final TicketGateQueryService gateQueryService;
    private final TicketWhatsAppDelivery whatsAppDelivery;

    public TicketPurchaseService(
            TicketRepository ticketRepository,
            TicketService ticketService,
            Environment environment,
            @Value("${scanny.tickets.hold-ttl-minutes:10}") long holdTtlMinutes,
            TicketWaitlistService ticketWaitlistService,
            AccountingEventPublisher accountingEventPublisher,
            TicketInventoryService inventoryService,
            TicketAccessTokens accessTokens,
            TicketMetadataParser metadataParser,
            TicketEventResolver eventResolver,
            TicketQueueService queueService,
            TicketTransferService transferService,
            TicketGateQueryService gateQueryService,
            TicketWhatsAppDelivery whatsAppDelivery) {
        this.ticketRepository         = ticketRepository;
        this.ticketService            = ticketService;
        this.environment              = environment;
        this.holdTtlMinutes           = Math.max(1, holdTtlMinutes);
        this.ticketWaitlistService    = ticketWaitlistService;
        this.accountingEventPublisher = accountingEventPublisher;
        this.inventoryService         = inventoryService;
        this.accessTokens             = accessTokens;
        this.metadataParser           = metadataParser;
        this.eventResolver            = eventResolver;
        this.queueService             = queueService;
        this.transferService          = transferService;
        this.gateQueryService         = gateQueryService;
        this.whatsAppDelivery         = whatsAppDelivery;
    }

    @Transactional
    public TicketResponse createPublicEvent(TicketDtos.CreateTicketRequest request) {
        if (request == null || request.eventName() == null || request.eventName().isBlank()) {
            throw new ApiException(400, "Event name is required");
        }
        TicketDtos.CreateTicketRequest normalized = new TicketDtos.CreateTicketRequest(
            request.ticketType() != null && !request.ticketType().isBlank() ? request.ticketType() : "EVENT",
            request.eventName().trim(),
            request.eventDate(),
            "",
            "",
            "",
            Math.max(0, request.price()),
            request.currency() != null && !request.currency().isBlank() ? request.currency() : "UGX",
            1_000_000_000,
            request.expiresAt(),
            "public-web",
            request.metadata()
        );
        return ticketService.createTicket(normalized);
    }

    @Transactional(readOnly = true)
    public PublicTicketDtos.EventInfoResponse getEventForPurchase(String masterQrToken) {
        Ticket master = eventResolver.requireEventTemplate(masterQrToken);
        Map<String, Object> meta = metadataParser.parseMetadata(master.getMetadata());
        Instant now = Instant.now();
        List<PublicTicketDtos.TicketClassOption> classes = inventoryService.parseClasses(
            meta, master.getTicketType(), master.getPrice(), master.getId(), now);
        List<PublicTicketDtos.TicketTableOption> tables = inventoryService.parseTables(meta, master.getId(), now);

        Instant saleStartsAt = master.getSaleStartsAt();
        Instant saleEndsAt = master.getSaleEndsAt();
        boolean saleOpen = (saleStartsAt == null || !now.isBefore(saleStartsAt))
            && (saleEndsAt == null || !now.isAfter(saleEndsAt));

        return new PublicTicketDtos.EventInfoResponse(
            master.getId(),
            master.getEventName(),
            master.getEventDate() != null ? master.getEventDate().toString() : null,
            master.getCurrency(),
            stringMeta(meta, "template", "classic"),
            classes,
            tables,
            stringMeta(meta, "payTo", ""),
            customerUrl + "/ticket/" + master.getQrToken(),
            stringMeta(meta, "eventImageUrl", ""),
            stringMeta(meta, "host", ""),
            saleStartsAt != null ? saleStartsAt.toString() : null,
            saleEndsAt != null ? saleEndsAt.toString() : null,
            saleOpen
        );
    }

    @Transactional
    public PublicTicketDtos.PurchaseResponse startPurchase(PublicTicketDtos.PurchaseRequest request) {
        return startPurchase(request, true);
    }

    /**
     * Completes a purchase for an entry already being drained by {@link QueueProcessorScheduler}.
     * Skips auto-queue redirection so processing cannot re-enqueue a duplicate Waiting row.
     */
    @Transactional
    public PublicTicketDtos.PurchaseResponse startPurchaseFromQueue(PublicTicketDtos.PurchaseRequest request) {
        return startPurchase(request, false);
    }

    private PublicTicketDtos.PurchaseResponse startPurchase(
            PublicTicketDtos.PurchaseRequest request, boolean allowAutoQueue) {
        Ticket master = eventResolver.requireEventTemplateForUpdate(request.masterQrToken());
        Instant now = Instant.now();
        if (master.getSaleStartsAt() != null && now.isBefore(master.getSaleStartsAt())) {
            throw new ApiException(423, "Ticket sales open on " + master.getSaleStartsAt());
        }
        if (master.getSaleEndsAt() != null && now.isAfter(master.getSaleEndsAt())) {
            throw new ApiException(410, "Ticket sales for this event have closed");
        }

        String email = optionalEmail(request.holderEmail());
        String name = requireText(request.holderName(), "Your name is required");
        String phone = requirePhone(request.holderPhone());
        String ticketClass = requireText(request.ticketClass(), "Select a ticket class or table");
        int quantity = (request.quantity() == null || request.quantity() < 1) ? 1
                       : Math.min(request.quantity(), 10);

        org.slf4j.LoggerFactory.getLogger(TicketPurchaseService.class)
                .info("Ticket purchase start phone={} event={} qty={}", phone, master.getEventName(), quantity);

        // ── Auto-queue under high concurrency ──────────────────────────────────
        // If active (Waiting/Processing) requests for this event exceed the threshold,
        // redirect this request into the queue automatically — no merchant action required.
        // Skipped when draining an existing queue entry (would create duplicates).
        if (allowAutoQueue) {
            PublicTicketDtos.QueueStatusResponse queued =
                queueService.autoQueueIfSaturated(request, master, name, phone, email, ticketClass, now);
            if (queued != null) {
                // The controller catches this and returns HTTP 202 when queueToken is set.
                throw new AutoQueueRedirectException(queued);
            }
        }

        // Skip duplicate-phone check for group bookings (qty>1 may be buying for friends)
        if (quantity == 1 && ticketRepository.existsByEventNameAndHolderPhoneAndPaymentStatusAndMasterTicketIdIsNotNull(
                master.getEventName(), phone, PaymentStatus.Paid)) {
            if (!h2ProfileActive()) {
                throw new ApiException(409, "This WhatsApp number already has a paid ticket for this event. Check WhatsApp or use a different number.");
            }
        }

        Map<String, Object> masterMeta = metadataParser.parseMetadata(master.getMetadata());
        inventoryService.validateClassSaleConstraints(masterMeta, ticketClass, request.presaleCode(), now);

        int basePrice = inventoryService.resolveSelectionPrice(masterMeta, ticketClass, master.getPrice());
        if (basePrice < 0) {
            throw new ApiException(400, "Unknown ticket class or table");
        }
        int pricePerTicket = basePrice + SERVICE_FEE_PER_TRANSACTION;

        Integer capacity = inventoryService.resolveSelectionCapacity(masterMeta, ticketClass);

        // Claim token bypasses the sold-out check for one ticket
        boolean hasValidClaim = request.claimToken() != null
            && ticketWaitlistService.isValidClaimToken(master.getId(), ticketClass, request.claimToken());

        if (!hasValidClaim) {
            inventoryService.assertInventoryAvailableForQuantity(master.getId(), ticketClass, capacity, quantity, now);
        }

        // Create all attendee tickets
        List<String> ticketIds = new ArrayList<>();
        List<String> viewUrls = new ArrayList<>();
        List<String> ticketCodes = new ArrayList<>();
        String paymentId = accessTokens.generateImmediatePaymentId();

        for (int i = 0; i < quantity; i++) {
            Ticket attendee = new Ticket();
            attendee.setId(accessTokens.generateUniqueTicketId());
            attendee.setQrToken(accessTokens.generateQrToken());
            attendee.setAccessToken(accessTokens.generateAccessToken());
            attendee.setMasterTicketId(master.getId());
            attendee.setTicketType(ticketClass);
            attendee.setEventName(master.getEventName());
            attendee.setEventDate(master.getEventDate());
            attendee.setHolderName(quantity > 1 && i > 0 ? name + " (guest " + (i + 1) + ")" : name);
            attendee.setHolderPhone(phone);
            attendee.setHolderEmail(email);
            attendee.setPrice(pricePerTicket);
            attendee.setCurrency(master.getCurrency());
            attendee.setUsageLimit(1);
            attendee.setUsageCount(0);
            attendee.setExpiresAt(master.getExpiresAt());
            attendee.setStatus(TicketStatus.Active);
            attendee.setPaymentStatus(PaymentStatus.Unpaid);
            attendee.setHoldExpiresAt(now.plus(holdTtlMinutes, ChronoUnit.MINUTES));
            attendee.setIssuedBy("public-purchase");
            attendee.setMetadata(metadataParser.serializeAttendeeMetadata(masterMeta, ticketClass));
            attendee.setCreatedAt(now);

            attendee = ticketRepository.save(attendee);

            // Instant-pay
            attendee.setPaymentStatus(PaymentStatus.Paid);
            attendee.setPaymentReference(paymentId);
            attendee.setHoldExpiresAt(null);
            attendee.setUpdatedAt(Instant.now());
            ticketRepository.save(attendee);

            ticketIds.add(attendee.getId());
            viewUrls.add(accessTokens.buildViewUrl(attendee.getAccessToken()));
            ticketCodes.add(shortCodeForTicketId(attendee.getId()));
        }

        if (hasValidClaim) {
            ticketWaitlistService.consumeClaimToken(request.claimToken());
        }

        ticketService.refreshStatsBroadcast();

        String firstId = ticketIds.get(0);
        String firstViewUrl = viewUrls.get(0);
        return new PublicTicketDtos.PurchaseResponse(
            firstId,
            shortCodeForTicketId(firstId),
            paymentId,
            PaymentIntentStatus.Paid,
            quantity > 1
                ? quantity + " tickets created and marked paid"
                : "Ticket created and marked paid",
            firstViewUrl,
            ticketIds,
            viewUrls,
            ticketCodes
        );
    }

    /**
     * Thrown internally when startPurchase() detects high concurrency and needs to
     * redirect the request into the queue. Caught by the controller which returns HTTP 202.
     */
    public static class AutoQueueRedirectException extends RuntimeException {
        private final PublicTicketDtos.QueueStatusResponse queueStatus;
        public AutoQueueRedirectException(PublicTicketDtos.QueueStatusResponse queueStatus) {
            super("Auto-queued due to high concurrency");
            this.queueStatus = queueStatus;
        }
        public PublicTicketDtos.QueueStatusResponse getQueueStatus() { return queueStatus; }
    }

    /** Waitlist delegation. */
    public PublicTicketDtos.WaitlistJoinResponse joinWaitlist(PublicTicketDtos.WaitlistJoinRequest request) {
        return queueService.joinWaitlist(request);
    }

    public void leaveWaitlist(String waitlistId) {
        queueService.leaveWaitlist(waitlistId);
    }

    @Transactional
    public void confirmPurchaseFromPayment(String attendeeTicketId, String paymentId) {
        Ticket ticket = ticketRepository.findById(attendeeTicketId)
            .orElseThrow(() -> new ApiException(404, "Ticket not found"));

        if (!ticket.isAttendeeTicket()) {
            throw new ApiException(400, "Not an attendee ticket");
        }
        if (ticket.getPaymentStatus() == PaymentStatus.Paid) {
            return;
        }

        ticket.setPaymentStatus(PaymentStatus.Paid);
        ticket.setPaymentReference(paymentId != null ? paymentId : "");
        ticket.setHoldExpiresAt(null);
        ticket.setUpdatedAt(Instant.now());
        ticketRepository.save(ticket);

        ticketService.refreshStatsBroadcast();

        // ── Accounting event ──────────────────────────────────────────────────
        try {
            long price      = ticket.getPrice();
            long commission = platformCommissionUgx;
            long payee      = Math.max(0, price - commission);
            accountingEventPublisher.publish(new AccountingEvent(
                    "TICKET_SOLD:" + attendeeTicketId,
                    "TICKET_SOLD",   // maps to TICKET_SOLD posting rule (deferred revenue)
                    "TICKETING",
                    attendeeTicketId,
                    price, commission, payee,
                    0L, 0L, 0L,
                    null, null, null,
                    ticket.getMasterTicketId(),
                    "MOMO",
                    "Ticket sold — " + ticket.getEventName(),
                    null
            ));
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(TicketPurchaseService.class)
                .error("[Accounting] Failed to publish ticket sold event for {}: {}",
                    attendeeTicketId, ex.getMessage(), ex);
        }
    }

    /** Call after purchase transaction commits (from controller). */
    public void deliverTicketWhatsApp(String attendeeTicketId, String viewUrl) {
        whatsAppDelivery.deliverTicketWhatsApp(attendeeTicketId, viewUrl);
    }

    @Transactional
    public PublicTicketDtos.QueueStatusResponse joinQueue(PublicTicketDtos.PurchaseRequest request) {
        return queueService.joinQueue(request);
    }

    @Transactional(readOnly = true)
    public PublicTicketDtos.QueueStatusResponse getQueueStatus(String queueToken) {
        return queueService.getQueueStatus(queueToken);
    }

    @Transactional
    public PublicTicketDtos.TransferInitiateResponse initiateTransfer(String accessToken) {
        return transferService.initiateTransfer(accessToken);
    }

    @Transactional(readOnly = true)
    public PublicTicketDtos.TransferInfoResponse getTransferInfo(String transferToken) {
        return transferService.getTransferInfo(transferToken);
    }

    @Transactional
    public PublicTicketDtos.TransferAcceptResponse acceptTransfer(PublicTicketDtos.TransferAcceptRequest request) {
        return transferService.acceptTransfer(request);
    }

    @Transactional(readOnly = true)
    public PublicTicketDtos.AttendeeTicketView getAttendeeView(String accessToken) {
        Ticket ticket = ticketRepository.findByAccessToken(accessToken.trim())
            .orElseThrow(() -> new ApiException(404, "Ticket not found"));

        if (!ticket.isAttendeeTicket()) {
            throw new ApiException(404, "Ticket not found");
        }

        Map<String, Object> meta = metadataParser.parseMetadata(ticket.getMetadata());
        String purchaseUrl = "";
        if (ticket.getMasterTicketId() != null) {
            purchaseUrl = ticketRepository.findById(ticket.getMasterTicketId())
                .map(master -> customerUrl + "/ticket/" + master.getQrToken())
                .orElse("");
        }
        return new PublicTicketDtos.AttendeeTicketView(
            ticket.getId(),
            ticket.getTicketType(),
            ticket.getEventName(),
            ticket.getEventDate() != null ? ticket.getEventDate().toString() : null,
            ticket.getHolderName(),
            ticket.getHolderEmail(),
            ticket.getHolderPhone(),
            ticket.getPrice(),
            ticket.getCurrency(),
            ticket.getStatus().name(),
            ticket.getPaymentStatus().name(),
            ticket.canBeUsed(),
            stringMeta(meta, "template", "classic"),
            ticket.getMetadata(),
            accessTokens.buildViewUrl(ticket.getAccessToken()),
            ticket.getQrToken(),
            shortCodeForTicketId(ticket.getId()),
            accessTokens.buildGateQrPayload(ticket),
            accessTokens.buildGateUrl(ticket),
            purchaseUrl
        );
    }

    @Transactional
    public TicketDtos.ScanValidationResponse validateGatePayload(TicketDtos.ScanPayloadRequest request) {
        return gateQueryService.validateGatePayload(request);
    }

    @Transactional(readOnly = true)
    public PublicTicketDtos.EventTrackingMetrics getEventTrackingMetrics(String rawTicketId) {
        return gateQueryService.getEventTrackingMetrics(rawTicketId);
    }

    @Transactional(readOnly = true)
    public List<PublicTicketDtos.RedeemedAttendee> getRedeemedAttendees(String rawEventId, String query) {
        return gateQueryService.getRedeemedAttendees(rawEventId, query);
    }

    private boolean h2ProfileActive() {
        for (String profile : environment.getActiveProfiles()) {
            if ("h2".equalsIgnoreCase(profile)) {
                return true;
            }
        }
        return false;
    }
}
