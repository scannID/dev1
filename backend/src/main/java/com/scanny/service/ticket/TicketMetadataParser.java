package com.scanny.service.ticket;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Ticket metadata JSON parsing/serialisation helpers. */
@Component
public class TicketMetadataParser {

    private final ObjectMapper objectMapper;

    public TicketMetadataParser(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> parseMetadata(String metadata) {
        if (metadata == null || metadata.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(metadata, new TypeReference<>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }

    public String serializeAttendeeMetadata(Map<String, Object> masterMeta, String ticketClass) {
        try {
            Map<String, Object> copy = new LinkedHashMap<>(masterMeta);
            copy.put("selectedClass", ticketClass);
            copy.put("issuedVia", "public-purchase");
            return objectMapper.writeValueAsString(copy);
        } catch (Exception e) {
            return "{}";
        }
    }

    public static String stringMeta(Map<String, Object> meta, String key, String fallback) {
        Object value = meta.get(key);
        return value == null ? fallback : String.valueOf(value);
    }

    public static String parseOptionalString(Object value) {
        if (value == null) {
            return null;
        }
        String str = String.valueOf(value).trim();
        return str.isBlank() || "null".equalsIgnoreCase(str) ? null : str;
    }
}
