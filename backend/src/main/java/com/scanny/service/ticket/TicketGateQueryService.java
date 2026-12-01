package com.scanny.service.ticket;

import static com.scanny.service.ticket.TicketAccessTokens.normalizeTicketId;
import static com.scanny.service.ticket.TicketAccessTokens.shortCodeForTicketId;
import static com.scanny.service.ticket.TicketMetadataParser.stringMeta;

import com.scanny.dto.PublicTicketDtos;
import com.scanny.dto.TicketDtos;
import com.scanny.entity.Ticket;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.PaymentStatus;
import com.scanny.model.enums.TicketStatus;
import com.scanny.repository.TicketRepository;
import com.scanny.service.TicketService;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Gate scan validation and event tracking / redeemed-attendee queries.
 * Transaction boundaries are owned by the calling facade ({@code TicketPurchaseService}).
 */
@Component
public class TicketGateQueryService {

    private final TicketRepository ticketRepository;
    private final TicketService ticketService;
    private final TicketAccessTokens accessTokens;
    private final TicketMetadataParser metadataParser;

    public TicketGateQueryService(
            TicketRepository ticketRepository,
            TicketService ticketService,
            TicketAccessTokens accessTokens,
            TicketMetadataParser metadataParser) {
        this.ticketRepository = ticketRepository;
        this.ticketService = ticketService;
        this.accessTokens = accessTokens;
        this.metadataParser = metadataParser;
    }

    public TicketDtos.ScanValidationResponse validateGatePayload(TicketDtos.ScanPayloadRequest request) {
        return ticketService.scanTicketPayload(request);
    }

    public PublicTicketDtos.EventTrackingMetrics getEventTrackingMetrics(String rawTicketId) {
        String ticketId = normalizeTicketId(rawTicketId);
        Ticket master = resolveMaster(ticketId);
        List<Ticket> attendees = ticketRepository.findByMasterTicketIdOrderByCreatedAtDesc(master.getId());
        long ordered = attendees.size();
        long purchased = attendees.stream().filter(t -> t.getPaymentStatus() == PaymentStatus.Paid).count();
        long pending = attendees.stream().filter(t -> t.getPaymentStatus() == PaymentStatus.Unpaid).count();
        long redeemed = attendees.stream().filter(t -> t.getStatus() == TicketStatus.Redeemed).count();
        long totalCollected = attendees.stream()
            .filter(t -> t.getPaymentStatus() == PaymentStatus.Paid)
            .mapToLong(Ticket::getPrice)
            .sum();

        Map<String, Object> meta = metadataParser.parseMetadata(master.getMetadata());
        List<PublicTicketDtos.RecentAttendee> recent = attendees.stream()
            .limit(25)
            .map(t -> {
                boolean paid = t.getPaymentStatus() == PaymentStatus.Paid;
                String viewUrl = paid && t.getAccessToken() != null && !t.getAccessToken().isBlank()
                    ? accessTokens.buildViewUrl(t.getAccessToken())
                    : "";
                String qrPayload = paid ? accessTokens.buildGateQrPayload(t) : "";
                String gateUrl = paid ? accessTokens.buildGateUrl(t) : "";
                return new PublicTicketDtos.RecentAttendee(
                    t.getId(),
                    t.getHolderName(),
                    t.getHolderEmail(),
                    t.getHolderPhone(),
                    t.getTicketType(),
                    t.getPrice(),
                    t.getCurrency(),
                    t.getPaymentStatus().name(),
                    t.getStatus().name(),
                    t.getCreatedAt(),
                    viewUrl,
                    qrPayload,
                    gateUrl
                );
            })
            .toList();

        return new PublicTicketDtos.EventTrackingMetrics(
            master.getId(),
            master.getEventName(),
            master.getEventDate() != null ? master.getEventDate().toString() : null,
            stringMeta(meta, "host", ""),
            stringMeta(meta, "eventImageUrl", ""),
            master.getStatus().name(),
            ordered,
            purchased,
            pending,
            redeemed,
            totalCollected,
            master.getCurrency() != null ? master.getCurrency() : "UGX",
            accessTokens.customerUrl() + "/ticket/" + master.getQrToken(),
            master.getCreatedAt(),
            recent
        );
    }

    public List<PublicTicketDtos.RedeemedAttendee> getRedeemedAttendees(String rawEventId, String query) {
        String eventId = normalizeTicketId(rawEventId);
        Ticket master = resolveMaster(eventId);

        String codeQuery = query == null ? "" : query.trim().replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
        boolean hasSearch = !codeQuery.isBlank();
        if (hasSearch && codeQuery.length() != 4) {
            return List.of();
        }

        return ticketRepository.findByMasterTicketIdOrderByCreatedAtDesc(master.getId()).stream()
            .filter(Ticket::isAttendeeTicket)
            .filter(t -> t.getStatus() == TicketStatus.Redeemed)
            .filter(t -> {
                if (!hasSearch) return true;
                String ticketCode = shortCodeForTicketId(t.getId());
                return ticketCode.equalsIgnoreCase(codeQuery);
            })
            .map(t -> new PublicTicketDtos.RedeemedAttendee(
                t.getId(),
                shortCodeForTicketId(t.getId()),
                t.getHolderName(),
                t.getHolderPhone(),
                t.getTicketType(),
                t.getPaymentStatus() != null ? t.getPaymentStatus().name() : "",
                t.getStatus() != null ? t.getStatus().name() : "",
                t.getRedeemedAt() != null ? t.getRedeemedAt() : t.getUpdatedAt()
            ))
            .toList();
    }

    /** Resolves the event master from an event template id or any of its attendee ticket ids. */
    private Ticket resolveMaster(String ticketId) {
        Ticket seed = ticketRepository.findById(ticketId)
            .orElseThrow(() -> new ApiException(404, "No event found for that ticket ID"));
        if (seed.isEventTemplate()) {
            return seed;
        } else if (seed.isAttendeeTicket() && seed.getMasterTicketId() != null) {
            return ticketRepository.findById(seed.getMasterTicketId())
                .orElseThrow(() -> new ApiException(404, "No event found for that ticket ID"));
        }
        throw new ApiException(400, "That ticket ID is not an event tracking code");
    }
}
