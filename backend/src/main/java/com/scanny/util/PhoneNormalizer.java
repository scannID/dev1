package com.scanny.util;

import com.scanny.exception.ApiException;

/**
 * Normalises Ugandan phone numbers to the canonical {@code +256XXXXXXXXX} form
 * (rent owner MoMo / tenant phone storage).
 *
 * <p>Storage format differs from {@link PhoneUtils} (digits {@code 256…}) on purpose —
 * do not swap callers without a data migration.
 */
public final class PhoneNormalizer {

    private PhoneNormalizer() {}

    /**
     * @return normalised {@code +256…}, or empty string if {@code raw} is blank
     * @throws ApiException 400 if the number cannot be mapped to 9 subscriber digits
     */
    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) return "";

        String e164 = PhoneCanonical.toE164(raw);
        if (!e164.isBlank()) {
            return e164;
        }
        throw new ApiException(400,
                "Invalid phone number '" + raw + "'. Expected a Ugandan number (9 subscriber digits).");
    }

    public static String normalizeOptional(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return normalize(raw);
    }
}
