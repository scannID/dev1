package com.scanny.service.ticket;

import com.scanny.entity.Ticket;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.TicketStatus;
import com.scanny.repository.TicketRepository;
import com.scanny.service.SystemBusyModeService;
import org.springframework.stereotype.Component;

/** Resolves the event template (master ticket) for public purchase flows. */
@Component
public class TicketEventResolver {

    private final TicketRepository ticketRepository;
    private final SystemBusyModeService systemBusyModeService;

    public TicketEventResolver(TicketRepository ticketRepository, SystemBusyModeService systemBusyModeService) {
        this.ticketRepository = ticketRepository;
        this.systemBusyModeService = systemBusyModeService;
    }

    public Ticket requireEventTemplate(String qrTokenOrId) {
        // System-wide busy mode blocks all ticket purchases.
        if (systemBusyModeService.isSystemBusy()) {
            throw new ApiException(503, systemBusyModeService.getPauseMessage());
        }
        String clean = qrTokenOrId.trim();
        Ticket ticket = ticketRepository.findByQrToken(clean)
            .or(() -> ticketRepository.findById(clean))
            .orElseThrow(() -> new ApiException(404, "Event not found"));
        if (!ticket.isEventTemplate()) {
            throw new ApiException(400, "This QR is an individual ticket, not an event purchase link");
        }
        if (ticket.getStatus() == TicketStatus.Cancelled) {
            throw new ApiException(410, "Ticket sales for this event have been stopped");
        }
        return ticket;
    }

    /** Lock the master event row so concurrent purchases cannot oversell. */
    public Ticket requireEventTemplateForUpdate(String qrToken) {
        Ticket unlocked = requireEventTemplate(qrToken);
        return ticketRepository.findByIdForUpdate(unlocked.getId())
            .orElseThrow(() -> new ApiException(404, "Event not found"));
    }
}
