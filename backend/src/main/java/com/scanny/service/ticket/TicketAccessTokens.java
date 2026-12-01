package com.scanny.service.ticket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.scanny.entity.Ticket;
import com.scanny.exception.ApiException;
import com.scanny.repository.TicketRepository;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Ticket ids, tokens, short codes and the customer-facing / gate URLs and QR payloads. */
@Component
public class TicketAccessTokens {

    private final TicketRepository ticketRepository;
    private final ObjectMapper objectMapper;
    private final String customerUrl;

    public TicketAccessTokens(
            TicketRepository ticketRepository,
            ObjectMapper objectMapper,
            @Value("${scanny.scan-base-url:https://scanny.app}") String customerUrl) {
        this.ticketRepository = ticketRepository;
        this.objectMapper = objectMapper;
        this.customerUrl = customerUrl;
    }

    public String customerUrl() {
        return customerUrl;
    }

    public String generateUniqueTicketId() {
        for (int i = 0; i < 12; i++) {
            String candidate = generateTicketId();
            if (!ticketRepository.existsById(candidate)) {
                return candidate;
            }
        }
        throw new ApiException(500, "Could not generate a unique ticket code");
    }

    static String generateTicketId() {
        final char[] alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".toCharArray();
        ThreadLocalRandom random = ThreadLocalRandom.current();
        char[] out = new char[4];
        for (int i = 0; i < out.length; i++) {
            out[i] = alphabet[random.nextInt(alphabet.length)];
        }
        return new String(out);
    }

    public String generateQrToken() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    public String generateAccessToken() {
        return UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    }

    public String generateImmediatePaymentId() {
        return "PAY-LOCAL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }

    public static String shortCodeForTicketId(String ticketId) {
        if (ticketId == null || ticketId.isBlank()) {
            return "";
        }
        String normalized = ticketId.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
        if (normalized.length() <= 4) {
            return normalized;
        }
        return normalized.substring(normalized.length() - 4);
    }

    public static String normalizeTicketId(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ApiException(400, "Ticket ID is required");
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if (normalized.startsWith("#")) {
            normalized = normalized.substring(1).trim();
        }
        if (normalized.isBlank()) {
            throw new ApiException(400, "Ticket ID is required");
        }
        return normalized;
    }

    public String buildViewUrl(String accessToken) {
        return customerUrl + "/ticket/view/" + accessToken;
    }

    public String buildGateQrPayload(Ticket ticket) {
        Map<String, String> payload = new LinkedHashMap<>();
        payload.put("v", "1");
        payload.put("ticketId", ticket.getId());
        payload.put("code", shortCodeForTicketId(ticket.getId()));
        payload.put("eventId", ticket.getMasterTicketId() != null ? ticket.getMasterTicketId() : "");
        payload.put("paymentId", ticket.getPaymentReference() != null ? ticket.getPaymentReference() : "");
        payload.put("qrToken", ticket.getQrToken());
        try {
            String json = objectMapper.writeValueAsString(payload);
            String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return "SCANNY:TICKET:" + encoded;
        } catch (Exception e) {
            return ticket.getQrToken();
        }
    }

    public String buildGateUrl(Ticket ticket) {
        String payload = buildGateQrPayload(ticket);
        try {
            return customerUrl + "/ticket/gate?p=" + java.net.URLEncoder.encode(payload, java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception e) {
            return customerUrl + "/ticket/gate?p=" + payload;
        }
    }
}
