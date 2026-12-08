package com.scanny.integration;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Default bank payout rail — logs and marks transfers as PROCESSING → PAID in stub mode.
 */
@Component
public class StubBankPayoutProvider implements BankPayoutProvider {

    private static final Logger log = LoggerFactory.getLogger(StubBankPayoutProvider.class);

    private final String mode;
    private final Map<String, PayoutResult> byRef = new ConcurrentHashMap<>();

    public StubBankPayoutProvider(
            @Value("${scanny.integrations.bank.mode:stub}") String mode
    ) {
        this.mode = mode == null || mode.isBlank() ? "stub" : mode.trim();
    }

    @Override
    public String id() {
        return "bank-payout";
    }

    @Override
    public String displayName() {
        return "Bank transfer";
    }

    @Override
    public String mode() {
        return mode;
    }

    @Override
    public boolean isAvailable() {
        return true;
    }

    @Override
    public PayoutResult initiate(PayoutCommand command) {
        if (!"stub".equalsIgnoreCase(mode)) {
            // Live seam — implement real bank/API client and return its result.
            throw new IllegalStateException(
                    "Bank payout live mode is not wired yet. Keep scanny.integrations.bank.mode=stub."
            );
        }
        String ref = "BANK-STUB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        log.info(
                "BANK STUB payout id={} bank={} account={} amount={} {}",
                command.payoutId(),
                command.bankCode(),
                mask(command.accountNumber()),
                command.amount(),
                command.currency()
        );
        PayoutResult result = new PayoutResult(
                "PROCESSING",
                ref,
                "Bank transfer queued (stub).",
                Map.of(
                        "mode", "stub",
                        "bankCode", nullToEmpty(command.bankCode()),
                        "accountName", nullToEmpty(command.accountName())
                )
        );
        byRef.put(ref, result);
        return result;
    }

    @Override
    public PayoutResult queryStatus(String providerReference) {
        PayoutResult existing = byRef.get(providerReference);
        if (existing == null) {
            return PayoutResult.of("UNKNOWN", providerReference, "No stub payout found for reference.");
        }
        // Auto-complete stub transfers for local flows.
        PayoutResult paid = new PayoutResult(
                "PAID",
                providerReference,
                "Bank transfer confirmed (stub).",
                existing.metadata()
        );
        byRef.put(providerReference, paid);
        return paid;
    }

    private static String mask(String account) {
        if (account == null || account.length() < 4) {
            return "****";
        }
        return "****" + account.substring(account.length() - 4);
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
