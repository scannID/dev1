package com.scanny.service.ticket;

import com.scanny.exception.ApiException;
import com.scanny.util.PhoneUtils;
import java.util.Locale;
import java.util.regex.Pattern;

/** Stateless request-field validation shared by purchase, queue and transfer flows. */
public final class TicketInputValidation {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
        "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$"
    );

    private TicketInputValidation() {}

    public static String optionalEmail(String email) {
        if (email == null || email.isBlank()) {
            return "";
        }
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new ApiException(400, "Enter a valid email address");
        }
        return normalized;
    }

    public static String requirePhone(String phone) {
        String normalized = PhoneUtils.normalize(phone);
        if (normalized.isBlank() || normalized.length() < 9) {
            throw new ApiException(400, "WhatsApp number is required");
        }
        return normalized;
    }

    public static String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new ApiException(400, message);
        }
        return value.trim();
    }
}
