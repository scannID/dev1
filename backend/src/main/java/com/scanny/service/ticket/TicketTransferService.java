package com.scanny.service.ticket;

import static com.scanny.service.ticket.TicketInputValidation.optionalEmail;
import static com.scanny.service.ticket.TicketInputValidation.requirePhone;
import static com.scanny.service.ticket.TicketInputValidation.requireText;

import com.scanny.dto.PublicTicketDtos;
import com.scanny.entity.Ticket;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.PaymentStatus;
import com.scanny.model.enums.TicketStatus;
import com.scanny.repository.TicketRepository;
import com.scanny.service.WhatsAppNotificationService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Ticket transfer logic. Transaction boundaries are owned by the calling facade
 * ({@code TicketPurchaseService}).
 */
@Component
public class TicketTransferService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(TicketTransferService.class);

    private final TicketRepository ticketRepository;
    private final WhatsAppNotificationService whatsAppNotificationService;
    private final TicketWhatsAppDelivery whatsAppDelivery;
    private final TicketAccessTokens accessTokens;

    public TicketTransferService(
            TicketRepository ticketRepository,
            WhatsAppNotificationService whatsAppNotificationService,
            TicketWhatsAppDelivery whatsAppDelivery,
            TicketAccessTokens accessTokens) {
        this.ticketRepository = ticketRepository;
        this.whatsAppNotificationService = whatsAppNotificationService;
        this.whatsAppDelivery = whatsAppDelivery;
        this.accessTokens = accessTokens;
    }

    public PublicTicketDtos.TransferInitiateResponse initiateTransfer(String accessToken) {
        if (accessToken == null || accessToken.isBlank()) {
            throw new ApiException(400, "Access token is required");
        }
        Ticket ticket = ticketRepository.findByAccessToken(accessToken.trim())
            .orElseThrow(() -> new ApiException(404, "Ticket not found"));

        if (ticket.getMasterTicketId() == null) {
            throw new ApiException(400, "Event templates cannot be transferred");
        }
        if (ticket.getPaymentStatus() != PaymentStatus.Paid) {
            throw new ApiException(400, "Only paid tickets can be transferred");
        }
        if (ticket.getStatus() != TicketStatus.Active) {
            throw new ApiException(400, "Ticket is " + ticket.getStatus() + " and cannot be transferred");
        }
        if (ticket.isExpired()) {
            throw new ApiException(400, "Ticket has expired and cannot be transferred");
        }

        String transferToken = "XFR-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase(Locale.ROOT);
        Instant expiresAt = Instant.now().plus(24, ChronoUnit.HOURS);

        ticket.setTransferToken(transferToken);
        ticket.setTransferExpiresAt(expiresAt);
        ticketRepository.save(ticket);

        String transferUrl = accessTokens.customerUrl() + "/ticket/transfer/" + transferToken;
        return new PublicTicketDtos.TransferInitiateResponse(transferToken, transferUrl, expiresAt.toString());
    }

    public PublicTicketDtos.TransferInfoResponse getTransferInfo(String transferToken) {
        if (transferToken == null || transferToken.isBlank()) {
            throw new ApiException(400, "Transfer token is required");
        }
        Ticket ticket = ticketRepository.findByTransferToken(transferToken.trim())
            .orElseThrow(() -> new ApiException(404, "Invalid or expired transfer link"));

        Instant now = Instant.now();
        if (ticket.getTransferExpiresAt() != null && now.isAfter(ticket.getTransferExpiresAt())) {
            return new PublicTicketDtos.TransferInfoResponse(
                ticket.getEventName(),
                ticket.getEventDate() != null ? ticket.getEventDate().toString() : null,
                ticket.getTicketType(),
                ticket.getHolderName(),
                null,
                false,
                "This transfer link has expired."
            );
        }

        if (ticket.getStatus() != TicketStatus.Active || ticket.getPaymentStatus() != PaymentStatus.Paid) {
            return new PublicTicketDtos.TransferInfoResponse(
                ticket.getEventName(),
                ticket.getEventDate() != null ? ticket.getEventDate().toString() : null,
                ticket.getTicketType(),
                ticket.getHolderName(),
                null,
                false,
                "This ticket is no longer eligible for transfer."
            );
        }

        return new PublicTicketDtos.TransferInfoResponse(
            ticket.getEventName(),
            ticket.getEventDate() != null ? ticket.getEventDate().toString() : null,
            ticket.getTicketType(),
            ticket.getHolderName(),
            ticket.getTransferExpiresAt() != null ? ticket.getTransferExpiresAt().toString() : null,
            true,
            null
        );
    }

    public PublicTicketDtos.TransferAcceptResponse acceptTransfer(PublicTicketDtos.TransferAcceptRequest request) {
        if (request == null || request.transferToken() == null || request.transferToken().isBlank()) {
            throw new ApiException(400, "Transfer token is required");
        }
        Ticket ticket = ticketRepository.findByTransferToken(request.transferToken().trim())
            .orElseThrow(() -> new ApiException(404, "Invalid or expired transfer link"));

        Instant now = Instant.now();
        if (ticket.getTransferExpiresAt() != null && now.isAfter(ticket.getTransferExpiresAt())) {
            throw new ApiException(410, "This transfer link has expired");
        }
        if (ticket.getStatus() != TicketStatus.Active || ticket.getPaymentStatus() != PaymentStatus.Paid) {
            throw new ApiException(400, "This ticket is not active or not paid and cannot be transferred");
        }

        String newName = requireText(request.newHolderName(), "Recipient name is required");
        String newPhone = requirePhone(request.newHolderPhone());
        String newEmail = optionalEmail(request.newHolderEmail());

        String previousHolderPhone = ticket.getHolderPhone();

        ticket.setTransferredFromPhone(previousHolderPhone);
        ticket.setHolderName(newName);
        ticket.setHolderPhone(newPhone);
        ticket.setHolderEmail(newEmail);
        ticket.setTransferToken(null);
        ticket.setTransferExpiresAt(null);

        // Invalidate old link by rotating access token
        String newAccessToken = UUID.randomUUID().toString().replace("-", "");
        ticket.setAccessToken(newAccessToken);

        Ticket saved = ticketRepository.save(ticket);
        String viewUrl = accessTokens.buildViewUrl(saved.getAccessToken());

        // Deliver new pass to recipient
        try {
            whatsAppDelivery.deliverTicketWhatsApp(saved.getId(), viewUrl);
        } catch (Exception ex) {
            log.warn("TRANSFER_RECIPIENT_WHATSAPP_FAILED err={}", ex.getMessage());
        }

        // Notify previous holder that transfer succeeded
        if (previousHolderPhone != null && !previousHolderPhone.isBlank()) {
            try {
                String transferNote = "Your ticket for " + saved.getEventName() + " (" + saved.getTicketType()
                    + ") has been successfully transferred to " + newName + ".";
                whatsAppNotificationService.sendText(previousHolderPhone, transferNote);
            } catch (Exception ex) {
                log.warn("TRANSFER_SENDER_WHATSAPP_FAILED err={}", ex.getMessage());
            }
        }

        return new PublicTicketDtos.TransferAcceptResponse(
            saved.getId(),
            viewUrl,
            "Ticket successfully transferred to " + newName
        );
    }
}
