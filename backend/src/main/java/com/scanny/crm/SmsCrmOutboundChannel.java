package com.scanny.crm;

import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * SMS channel — stub by default so CRM / OTP / rent can exercise the path without a gateway.
 *
 * <p>Go live: {@code scanny.crm.sms.mode=live}, set gateway URL + API key, implement
 * {@link #sendLive}.
 */
@Component
public class SmsCrmOutboundChannel implements CrmOutboundChannel {

    private static final Logger log = LoggerFactory.getLogger(SmsCrmOutboundChannel.class);

    private final String mode;
    private final boolean enabled;
    private final String gatewayUrl;
    private final String apiKey;

    public SmsCrmOutboundChannel(
            @Value("${scanny.crm.sms.mode:stub}") String mode,
            @Value("${scanny.crm.sms.enabled:true}") boolean enabled,
            @Value("${scanny.crm.sms.gateway-url:}") String gatewayUrl,
            @Value("${scanny.crm.sms.api-key:}") String apiKey
    ) {
        this.mode = mode == null || mode.isBlank() ? "stub" : mode.trim();
        this.enabled = enabled;
        this.gatewayUrl = gatewayUrl != null ? gatewayUrl : "";
        this.apiKey = apiKey != null ? apiKey : "";
    }

    @Override
    public String id() {
        return "SMS";
    }

    @Override
    public boolean isAvailable() {
        if (!enabled) {
            return false;
        }
        if (isStubMode()) {
            return true;
        }
        return !gatewayUrl.isBlank() && !apiKey.isBlank();
    }

    public boolean isStubMode() {
        return !"live".equalsIgnoreCase(mode);
    }

    @Override
    public SendResult sendTemplate(String toPhone, String templateKey, List<String> bodyParams, String bodyPreview) {
        String key = CrmWhatsAppTemplates.normalizeKey(templateKey);
        if (!enabled) {
            return SendResult.skipped("SMS disabled");
        }
        if (isStubMode()) {
            String ref = "SMS-STUB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            log.info("SMS STUB to={} key={} ref={} body={}", toPhone, key, ref, bodyPreview);
            return SendResult.sent(ref);
        }
        return sendLive(toPhone, key, bodyParams, bodyPreview);
    }

    /**
     * Live hook — replace with Africa's Talking / Twilio / aggregator HTTP client.
     */
    protected SendResult sendLive(String toPhone, String templateKey, List<String> bodyParams, String bodyPreview) {
        log.warn("SMS live mode selected but client not wired — to={} key={}", toPhone, templateKey);
        return SendResult.skipped("SMS live provider not wired yet");
    }
}
