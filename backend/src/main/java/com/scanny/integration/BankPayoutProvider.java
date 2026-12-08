package com.scanny.integration;

import java.util.Map;

/**
 * Bank transfer / payout rail (organiser, merchant, landlord settlements).
 * Stub by default; swap to live when banking API credentials arrive.
 */
public interface BankPayoutProvider {

    String id();

    String displayName();

    /** stub | live */
    String mode();

    boolean isAvailable();

    PayoutResult initiate(PayoutCommand command);

    PayoutResult queryStatus(String providerReference);

    record PayoutCommand(
            String payoutId,
            String bankCode,
            String accountNumber,
            String accountName,
            long amount,
            String currency,
            String narration
    ) {
    }

    record PayoutResult(
            String status,
            String providerReference,
            String message,
            Map<String, String> metadata
    ) {
        public static PayoutResult of(String status, String providerReference, String message) {
            return new PayoutResult(status, providerReference, message, Map.of());
        }
    }
}
