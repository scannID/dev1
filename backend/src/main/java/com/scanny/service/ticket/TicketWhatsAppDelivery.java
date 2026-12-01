package com.scanny.service.ticket;

import com.scanny.entity.Ticket;
import com.scanny.repository.TicketRepository;
import com.scanny.service.WhatsAppNotificationService;
import org.springframework.stereotype.Component;

/** Best-effort WhatsApp delivery of attendee tickets (never throws). */
@Component
public class TicketWhatsAppDelivery {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(TicketWhatsAppDelivery.class);

    private final TicketRepository ticketRepository;
    private final WhatsAppNotificationService whatsAppNotificationService;
    private final TicketAccessTokens accessTokens;

    public TicketWhatsAppDelivery(
            TicketRepository ticketRepository,
            WhatsAppNotificationService whatsAppNotificationService,
            TicketAccessTokens accessTokens) {
        this.ticketRepository = ticketRepository;
        this.whatsAppNotificationService = whatsAppNotificationService;
        this.accessTokens = accessTokens;
    }

    public void deliverTicketWhatsApp(String attendeeTicketId, String viewUrl) {
        try {
            Ticket ticket = ticketRepository.findById(attendeeTicketId).orElse(null);
            if (ticket == null) {
                log.warn("WhatsApp skipped — ticket {} not found", attendeeTicketId);
                return;
            }
            whatsAppNotificationService.sendAttendeeTicket(ticket, viewUrl, accessTokens.buildGateQrPayload(ticket));
        } catch (Exception ex) {
            log.warn("WhatsApp delivery error for {}: {}", attendeeTicketId, ex.toString());
        }
    }
}
