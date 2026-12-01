package com.scanny.util;

/**
 * Shared Uganda phone parsing used by both WhatsApp-digit and E.164 facades.
 *
 * <p>Does not choose a storage format — callers decide via {@link PhoneUtils}
 * (digits {@code 256…}) or {@link PhoneNormalizer} ({@code +256…}).
 */
public final class PhoneCanonical {

    private PhoneCanonical() {}

    /**
     * Returns the 9-digit Uganda subscriber number when the input can be mapped,
     * otherwise {@code null}. Does not throw.
     */
    public static String subscriberDigitsOrNull(String raw) {
        if (raw == null || raw.isBlank()) return null;

        String digits = raw.trim().replaceAll("[\\s\\-\\(\\)\\.]", "");
        digits = digits.replaceAll("\\D", "");
        if (digits.startsWith("00") && digits.length() > 4) {
            digits = digits.substring(2);
        }

        if (digits.startsWith("256") && digits.length() >= 12) {
            digits = digits.substring(3);
        } else if (digits.startsWith("0") && digits.length() == 10) {
            digits = digits.substring(1);
        } else if (digits.length() == 9 && digits.startsWith("7")) {
            // already subscriber form
        } else if (digits.length() != 9) {
            return null;
        }

        return digits.matches("\\d{9}") ? digits : null;
    }

    /** WhatsApp / Meta style: {@code 256XXXXXXXXX}. */
    public static String toWhatsAppDigits(String raw) {
        String sub = subscriberDigitsOrNull(raw);
        return sub == null ? "" : "256" + sub;
    }

    /** E.164 Uganda: {@code +256XXXXXXXXX}. */
    public static String toE164(String raw) {
        String sub = subscriberDigitsOrNull(raw);
        return sub == null ? "" : "+256" + sub;
    }

    /** Compare two phones by subscriber digits when both parse. */
    public static boolean sameNumber(String left, String right) {
        String a = subscriberDigitsOrNull(left);
        String b = subscriberDigitsOrNull(right);
        return a != null && a.equals(b);
    }
}
