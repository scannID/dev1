package com.scanny.util;

/**
 * Digits-only Uganda phones for Meta WhatsApp ({@code to} field): {@code 2567xxxxxxxx}.
 *
 * <p>Storage format differs from {@link PhoneNormalizer} ({@code +256…}) on purpose —
 * do not swap callers without a data migration.
 */
public final class PhoneUtils {

    private PhoneUtils() {}

    public static String normalize(String phone) {
        if (phone == null || phone.isBlank()) {
            return "";
        }
        String e164ish = PhoneCanonical.toWhatsAppDigits(phone);
        if (!e164ish.isBlank()) {
            return e164ish;
        }
        // Permissive fallback for non-UG / partial numbers (engagement matching).
        String digits = phone.replaceAll("\\D", "");
        if (digits.startsWith("00") && digits.length() > 4) {
            digits = digits.substring(2);
        }
        return digits;
    }

    public static boolean matches(String left, String right) {
        if (PhoneCanonical.sameNumber(left, right)) {
            return true;
        }
        String a = normalize(left);
        return !a.isBlank() && a.equals(normalize(right));
    }
}
