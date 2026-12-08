package com.scanny.integration;

import com.scanny.crm.SmsCrmOutboundChannel;
import com.scanny.efris.EfrisProperties;
import com.scanny.payment.PaymentProvider;
import com.scanny.payment.PaymentProviderRegistry;
import com.scanny.payment.config.PaymentProperties;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Reports stub vs live readiness for external rails.
 * Used by ops/admin to know what flips when credentials arrive.
 */
@Service
public class IntegrationReadinessService {

    private final PaymentProviderRegistry paymentProviderRegistry;
    private final PaymentProperties paymentProperties;
    private final EfrisProperties efrisProperties;
    private final SmsCrmOutboundChannel smsChannel;
    private final StubMailDeliveryService mailDelivery;
    private final BankPayoutProvider bankPayoutProvider;
    private final String whatsappEnabled;

    public IntegrationReadinessService(
            PaymentProviderRegistry paymentProviderRegistry,
            PaymentProperties paymentProperties,
            EfrisProperties efrisProperties,
            SmsCrmOutboundChannel smsChannel,
            StubMailDeliveryService mailDelivery,
            BankPayoutProvider bankPayoutProvider,
            @Value("${scanny.whatsapp.enabled:false}") String whatsappEnabled
    ) {
        this.paymentProviderRegistry = paymentProviderRegistry;
        this.paymentProperties = paymentProperties;
        this.efrisProperties = efrisProperties;
        this.smsChannel = smsChannel;
        this.mailDelivery = mailDelivery;
        this.bankPayoutProvider = bankPayoutProvider;
        this.whatsappEnabled = whatsappEnabled;
    }

    public List<IntegrationStatus> list() {
        List<IntegrationStatus> out = new ArrayList<>();

        out.add(paymentStatus("mtn-momo", "MTN MoMo", paymentProperties.getMtnMomo()));
        out.add(paymentStatus("airtel-money", "Airtel Money", paymentProperties.getAirtelMoney()));
        out.add(new IntegrationStatus(
                "payments-stub",
                "Payment stub / manual",
                "stub",
                true,
                true,
                "Default local rail; auto-complete via PAYMENTS_STUB_AUTO_COMPLETE_SECONDS"
        ));

        out.add(new IntegrationStatus(
                "efris",
                "URA EFRIS",
                efrisProperties.isEnabled() ? "live" : "stub",
                true,
                efrisProperties.isEnabled(),
                efrisProperties.isEnabled()
                        ? "Live submissions enabled — configure per-merchant TIN/device key"
                        : "Stub FDN/QR until EFRIS_ENABLED=true + merchant credentials"
        ));

        out.add(new IntegrationStatus(
                "email",
                "Transactional email",
                mailDelivery.mode(),
                true,
                mailDelivery.isLive(),
                mailDelivery.isLive()
                        ? "Sending via Spring Mail / SMTP"
                        : "Stub logs only — set scanny.integrations.email.mode=live + MAIL_*"
        ));

        out.add(new IntegrationStatus(
                "sms",
                "SMS",
                smsChannel.isStubMode() ? "stub" : "live",
                smsChannel.isAvailable(),
                !smsChannel.isStubMode() && smsChannel.isAvailable(),
                smsChannel.isStubMode()
                        ? "Stub accepts sends (logged). Go live: mode=live + gateway URL/key + client"
                        : "Live mode — ensure SMS HTTP client is implemented"
        ));

        out.add(new IntegrationStatus(
                bankPayoutProvider.id(),
                bankPayoutProvider.displayName(),
                bankPayoutProvider.mode(),
                bankPayoutProvider.isAvailable(),
                "live".equalsIgnoreCase(bankPayoutProvider.mode()),
                "live".equalsIgnoreCase(bankPayoutProvider.mode())
                        ? "Live bank API selected — implement client before production payouts"
                        : "Stub queues/confirms transfers locally"
        ));

        boolean wa = "true".equalsIgnoreCase(String.valueOf(whatsappEnabled).trim());
        out.add(new IntegrationStatus(
                "whatsapp",
                "WhatsApp (Meta)",
                wa ? "live" : "stub",
                true,
                wa,
                wa ? "WhatsApp Cloud API enabled" : "Disabled / dry-run until WHATSAPP_ENABLED=true"
        ));

        // Surface registered payment providers for debugging.
        for (PaymentProvider provider : paymentProviderRegistry.all()) {
            if ("stub".equals(provider.id()) || "mtn-momo".equals(provider.id()) || "airtel-money".equals(provider.id())) {
                continue;
            }
            out.add(new IntegrationStatus(
                    provider.id(),
                    provider.displayName(),
                    "unknown",
                    provider.isAvailable(),
                    false,
                    "Custom payment provider"
            ));
        }

        return out;
    }

    private IntegrationStatus paymentStatus(String id, String name, PaymentProperties.ProviderConfig config) {
        boolean stub = config.isStubMode();
        return new IntegrationStatus(
                id,
                name,
                stub ? "stub" : "live",
                stub || config.isLiveReady(),
                config.isLiveReady(),
                stub
                        ? "Stub collection active. Go live: mode=live + API credentials + implement live client"
                        : (config.isLiveReady()
                        ? "Credentials present — ensure live client methods are implemented"
                        : "mode=live but credentials incomplete")
        );
    }

    public record IntegrationStatus(
            String id,
            String name,
            String mode,
            boolean available,
            boolean liveReady,
            String notes
    ) {
    }
}
