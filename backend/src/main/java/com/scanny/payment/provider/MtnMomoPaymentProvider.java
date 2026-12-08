package com.scanny.payment.provider;

import com.scanny.entity.PaymentIntent;
import com.scanny.exception.ApiException;
import com.scanny.payment.PaymentIntentStatus;
import com.scanny.payment.PaymentProvider;
import com.scanny.payment.config.PaymentProperties;
import com.scanny.payment.model.PaymentCommand;
import com.scanny.payment.model.PaymentProviderResult;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * MTN Mobile Money provider.
 *
 * <p><b>Stub mode (default):</b> always available; simulates collection + split settlement
 * so checkout works end-to-end without MTN credentials.
 *
 * <p><b>Live mode:</b> set {@code scanny.payments.mtn-momo.mode=live} and credentials.
 * Implement {@link #initiateLive} / {@link #queryStatusLive} when API access arrives.
 */
@Component
public class MtnMomoPaymentProvider implements PaymentProvider {

    private static final Logger log = LoggerFactory.getLogger(MtnMomoPaymentProvider.class);

    private final PaymentProperties properties;
    private final PaymentProperties.ProviderConfig config;

    public MtnMomoPaymentProvider(PaymentProperties properties) {
        this.properties = properties;
        this.config = properties.getMtnMomo();
    }

    @Override
    public String id() {
        return "mtn-momo";
    }

    @Override
    public String displayName() {
        return "MTN MoMo";
    }

    @Override
    public boolean isAvailable() {
        // Stub is always selectable; live needs credentials.
        return config.isStubMode() || config.isLiveReady();
    }

    @Override
    public PaymentProviderResult initiate(PaymentCommand command) {
        if (config.isStubMode() || !config.isLiveReady()) {
            return initiateStub(command);
        }
        return initiateLive(command);
    }

    @Override
    public PaymentProviderResult queryStatus(PaymentCommand command, PaymentIntent intent) {
        if (config.isStubMode() || !config.isLiveReady()) {
            return queryStub(intent);
        }
        return queryStatusLive(command, intent);
    }

    @Override
    public Optional<PaymentProviderResult> handleWebhook(String rawBody, Map<String, String> headers) {
        if (config.isStubMode() || !config.isLiveReady()) {
            return Optional.empty();
        }
        // TODO(live): verify MTN callback signature, map status → PaymentProviderResult
        return Optional.empty();
    }

    private PaymentProviderResult initiateStub(PaymentCommand command) {
        log.info(
                "MTN MoMo STUB initiate paymentId={} gross={} merchant={} fee={}",
                command.paymentIntentId(),
                command.amount(),
                command.merchantPayout(),
                command.platformFee()
        );
        return new PaymentProviderResult(
                PaymentIntentStatus.Processing,
                "MTN-STUB-" + command.paymentIntentId(),
                "Approve the MTN MoMo prompt on your phone. We will confirm once payment is received.",
                Map.of(
                        "mode", "stub",
                        "provider", "mtn-momo",
                        "settlement", "split",
                        "merchantPayout", String.valueOf(command.merchantPayout()),
                        "platformFee", String.valueOf(command.platformFee())
                )
        );
    }

    private PaymentProviderResult queryStub(PaymentIntent intent) {
        int autoCompleteSeconds = properties.getStub().getAutoCompleteSeconds();
        if (autoCompleteSeconds > 0 && intent.getStatus() != PaymentIntentStatus.Paid) {
            Instant deadline = intent.getCreatedAt().plusSeconds(autoCompleteSeconds);
            if (Instant.now().isAfter(deadline)) {
                return new PaymentProviderResult(
                        PaymentIntentStatus.Paid,
                        intent.getProviderReference(),
                        "Payment confirmed (MTN MoMo stub)."
                );
            }
        }
        PaymentIntentStatus status = intent.getStatus() == PaymentIntentStatus.Pending
                ? PaymentIntentStatus.Processing
                : intent.getStatus();
        return new PaymentProviderResult(
                status,
                intent.getProviderReference(),
                intent.getCustomerMessage() != null
                        ? intent.getCustomerMessage()
                        : "Waiting for MTN MoMo confirmation."
        );
    }

    /**
     * Live hook — replace body with MTN Collection request-to-pay client.
     * Split settlement: merchant MoMo ← merchantPayout; Scanny ← platformFee.
     */
    protected PaymentProviderResult initiateLive(PaymentCommand command) {
        throw new ApiException(
                501,
                "MTN MoMo live initiate() not wired yet. Keep mode=stub until the API client is implemented."
        );
    }

    protected PaymentProviderResult queryStatusLive(PaymentCommand command, PaymentIntent intent) {
        throw new ApiException(
                501,
                "MTN MoMo live queryStatus() not wired yet. Keep mode=stub until the API client is implemented."
        );
    }
}
