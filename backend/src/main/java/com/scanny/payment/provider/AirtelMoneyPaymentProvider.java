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
 * Airtel Money provider — stub by default; live hooks ready for API credentials.
 */
@Component
public class AirtelMoneyPaymentProvider implements PaymentProvider {

    private static final Logger log = LoggerFactory.getLogger(AirtelMoneyPaymentProvider.class);

    private final PaymentProperties properties;
    private final PaymentProperties.ProviderConfig config;

    public AirtelMoneyPaymentProvider(PaymentProperties properties) {
        this.properties = properties;
        this.config = properties.getAirtelMoney();
    }

    @Override
    public String id() {
        return "airtel-money";
    }

    @Override
    public String displayName() {
        return "Airtel Money";
    }

    @Override
    public boolean isAvailable() {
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
        // TODO(live): verify Airtel callback and map status
        return Optional.empty();
    }

    private PaymentProviderResult initiateStub(PaymentCommand command) {
        log.info(
                "Airtel Money STUB initiate paymentId={} gross={} merchant={} fee={}",
                command.paymentIntentId(),
                command.amount(),
                command.merchantPayout(),
                command.platformFee()
        );
        return new PaymentProviderResult(
                PaymentIntentStatus.Processing,
                "AIRTEL-STUB-" + command.paymentIntentId(),
                "Approve the Airtel Money prompt on your phone. We will confirm once payment is received.",
                Map.of(
                        "mode", "stub",
                        "provider", "airtel-money",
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
                        "Payment confirmed (Airtel Money stub)."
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
                        : "Waiting for Airtel Money confirmation."
        );
    }

    protected PaymentProviderResult initiateLive(PaymentCommand command) {
        throw new ApiException(
                501,
                "Airtel Money live initiate() not wired yet. Keep mode=stub until the API client is implemented."
        );
    }

    protected PaymentProviderResult queryStatusLive(PaymentCommand command, PaymentIntent intent) {
        throw new ApiException(
                501,
                "Airtel Money live queryStatus() not wired yet. Keep mode=stub until the API client is implemented."
        );
    }
}
