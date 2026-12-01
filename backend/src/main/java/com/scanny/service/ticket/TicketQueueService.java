package com.scanny.service.ticket;

import static com.scanny.service.ticket.TicketInputValidation.optionalEmail;
import static com.scanny.service.ticket.TicketInputValidation.requirePhone;
import static com.scanny.service.ticket.TicketInputValidation.requireText;

import com.scanny.dto.PublicTicketDtos;
import com.scanny.entity.Ticket;
import com.scanny.entity.TicketQueueEntry;
import com.scanny.exception.ApiException;
import com.scanny.repository.TicketQueueRepository;
import com.scanny.service.TicketWaitlistService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Purchase queue and waitlist logic. Transaction boundaries (and the
 * {@code AutoQueueRedirectException} thrown to the controller) are owned by the
 * calling facade ({@code TicketPurchaseService}).
 */
@Component
public class TicketQueueService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(TicketQueueService.class);

    private final TicketQueueRepository ticketQueueRepository;
    private final TicketWaitlistService ticketWaitlistService;
    private final TicketEventResolver eventResolver;
    private final TicketInventoryService inventoryService;
    private final TicketMetadataParser metadataParser;

    /** Queue activates automatically when concurrent requests for an event exceed this. */
    private final int queueActivationThreshold;

    public TicketQueueService(
            TicketQueueRepository ticketQueueRepository,
            TicketWaitlistService ticketWaitlistService,
            TicketEventResolver eventResolver,
            TicketInventoryService inventoryService,
            TicketMetadataParser metadataParser,
            @Value("${scanny.tickets.queue-activation-threshold:3}") int queueActivationThreshold) {
        this.ticketQueueRepository = ticketQueueRepository;
        this.ticketWaitlistService = ticketWaitlistService;
        this.eventResolver = eventResolver;
        this.inventoryService = inventoryService;
        this.metadataParser = metadataParser;
        this.queueActivationThreshold = Math.max(1, queueActivationThreshold);
    }

    /**
     * Auto-queue under high concurrency: if the number of active (Waiting or Processing)
     * requests for the event is at/over threshold, enqueue this request and return its status;
     * otherwise return {@code null}.
     */
    public PublicTicketDtos.QueueStatusResponse autoQueueIfSaturated(
            PublicTicketDtos.PurchaseRequest request,
            Ticket master,
            String name,
            String phone,
            String email,
            String ticketClass,
            Instant now) {
        long activeInQueue = ticketQueueRepository.countByMasterIdAndStatus(master.getId(), "Waiting")
            + ticketQueueRepository.countByMasterIdAndStatus(master.getId(), "Processing");

        if (activeInQueue >= queueActivationThreshold) {
            log.info("AUTO_QUEUE event={} activeInQueue={} threshold={} phone={}",
                master.getEventName(), activeInQueue, queueActivationThreshold, phone);
            return joinQueueInternal(request, master, name, phone, email, ticketClass, now);
        }
        return null;
    }

    public PublicTicketDtos.QueueStatusResponse joinQueue(PublicTicketDtos.PurchaseRequest request) {
        Ticket master = eventResolver.requireEventTemplate(request.masterQrToken());
        Instant now = Instant.now();
        if (master.getSaleStartsAt() != null && now.isBefore(master.getSaleStartsAt())) {
            throw new ApiException(423, "Ticket sales open on " + master.getSaleStartsAt());
        }
        if (master.getSaleEndsAt() != null && now.isAfter(master.getSaleEndsAt())) {
            throw new ApiException(410, "Ticket sales for this event have closed");
        }

        String name = requireText(request.holderName(), "Your name is required");
        String phone = requirePhone(request.holderPhone());
        String ticketClass = requireText(request.ticketClass(), "Select a ticket class or table");
        String email = optionalEmail(request.holderEmail());

        Map<String, Object> masterMeta = metadataParser.parseMetadata(master.getMetadata());
        inventoryService.validateClassSaleConstraints(masterMeta, ticketClass, request.presaleCode(), now);

        return joinQueueInternal(request, master, name, phone, email, ticketClass, now);
    }

    /** Internal queue entry creation — shared by joinQueue() and the auto-queue path. */
    private PublicTicketDtos.QueueStatusResponse joinQueueInternal(
            PublicTicketDtos.PurchaseRequest request,
            Ticket master,
            String name,
            String phone,
            String email,
            String ticketClass,
            Instant now) {
        String queueId = "Q-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase(Locale.ROOT);
        TicketQueueEntry entry = new TicketQueueEntry();
        entry.setId(queueId);
        entry.setMasterId(master.getId());
        entry.setTicketClass(ticketClass);
        entry.setHolderName(name);
        entry.setHolderPhone(phone);
        entry.setHolderEmail(email);
        entry.setPaymentPhone(request.paymentPhone());
        entry.setProvider(request.provider());
        entry.setPresaleCode(request.presaleCode());
        entry.setStatus("Waiting");
        entry.setQueuedAt(now);
        entry.setExpiresAt(now.plus(15, ChronoUnit.MINUTES));
        ticketQueueRepository.save(entry);

        long waitingAhead = ticketQueueRepository.countWaitingAhead(master.getId(), "Waiting", entry.getQueuedAt(), entry.getId());
        long totalWaiting = ticketQueueRepository.countByMasterIdAndStatus(master.getId(), "Waiting");
        int position = (int) waitingAhead + 1;
        int waitSeconds = Math.max(2, position * 2);

        return new PublicTicketDtos.QueueStatusResponse(
            queueId, "Waiting", position, totalWaiting, waitSeconds, null, null, null
        );
    }

    public PublicTicketDtos.QueueStatusResponse getQueueStatus(String queueToken) {
        if (queueToken == null || queueToken.isBlank()) {
            throw new ApiException(400, "Queue token is required");
        }
        TicketQueueEntry entry = ticketQueueRepository.findById(queueToken.trim())
            .orElseThrow(() -> new ApiException(404, "Queue entry not found"));

        if ("Waiting".equalsIgnoreCase(entry.getStatus())) {
            long waitingAhead = ticketQueueRepository.countWaitingAhead(
                entry.getMasterId(), "Waiting", entry.getQueuedAt(), entry.getId());
            long totalWaiting = ticketQueueRepository.countByMasterIdAndStatus(entry.getMasterId(), "Waiting");
            int position = (int) waitingAhead + 1;
            int waitSeconds = Math.max(2, position * 2);
            return new PublicTicketDtos.QueueStatusResponse(
                entry.getId(), "Waiting", position, totalWaiting, waitSeconds, null, null, null
            );
        } else if ("Processing".equalsIgnoreCase(entry.getStatus())) {
            return new PublicTicketDtos.QueueStatusResponse(
                entry.getId(), "Processing", 1, 1L, 1, null, null, null
            );
        } else if ("Complete".equalsIgnoreCase(entry.getStatus())) {
            return new PublicTicketDtos.QueueStatusResponse(
                entry.getId(), "Complete", 0, 0L, 0,
                entry.getAttendeeTicketId(), entry.getViewUrl(), null
            );
        } else if ("Expired".equalsIgnoreCase(entry.getStatus())) {
            return new PublicTicketDtos.QueueStatusResponse(
                entry.getId(), "Expired", null, null, null, null, null,
                entry.getErrorMessage() != null ? entry.getErrorMessage() : "Queue session expired"
            );
        } else {
            return new PublicTicketDtos.QueueStatusResponse(
                entry.getId(), "Failed", null, null, null, null, null,
                entry.getErrorMessage() != null ? entry.getErrorMessage() : "Purchase failed"
            );
        }
    }

    public PublicTicketDtos.WaitlistJoinResponse joinWaitlist(PublicTicketDtos.WaitlistJoinRequest request) {
        return ticketWaitlistService.join(request);
    }

    public void leaveWaitlist(String waitlistId) {
        ticketWaitlistService.leave(waitlistId);
    }
}
