package com.scanny.crm;

import com.scanny.service.WhatsAppNotificationService;
import com.scanny.util.PhoneUtils;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * WhatsApp-first CRM outbound channel.
 * Uses Meta-configured WhatsApp when enabled; otherwise dry-runs as SKIPPED (not success).
 */
@Component
public class WhatsAppCrmOutboundChannel implements CrmOutboundChannel {

    private static final Logger log = LoggerFactory.getLogger(WhatsAppCrmOutboundChannel.class);

    private final WhatsAppNotificationService whatsAppNotificationService;
    private final boolean enabled;
    private final String apiUrl;
    private final String apiToken;

    public WhatsAppCrmOutboundChannel(
            WhatsAppNotificationService whatsAppNotificationService,
            @Value("${scanny.whatsapp.enabled:false}") boolean enabled,
            @Value("${scanny.whatsapp.api-url:}") String apiUrl,
            @Value("${scanny.whatsapp.api-token:}") String apiToken
    ) {
        this.whatsAppNotificationService = whatsAppNotificationService;
        this.enabled = enabled;
        this.apiUrl = apiUrl != null ? apiUrl : "";
        this.apiToken = apiToken != null ? apiToken : "";
    }

    @Override
    public String id() {
        return "WHATSAPP";
    }

    @Override
    public boolean isAvailable() {
        return enabled && !apiUrl.isBlank() && !apiToken.isBlank();
    }

    @Override
    public SendResult sendTemplate(String toPhone, String templateKey, List<String> bodyParams, String bodyPreview) {
        String phone = PhoneUtils.normalize(toPhone);
        if (phone.isBlank()) {
            return SendResult.failed("Missing phone");
        }
        String key = CrmWhatsAppTemplates.normalizeKey(templateKey);
        if (!isAvailable()) {
            log.info("CRM WhatsApp dry-run key={} to={} params={} body={}",
                    key, phone, bodyParams, bodyPreview);
            return SendResult.skipped("WhatsApp disabled or not configured");
        }
        try {
            String ref = whatsAppNotificationService.sendCrmTemplate(phone, key, bodyParams, bodyPreview);
            if (ref == null || ref.isBlank()) {
                return SendResult.failed("Empty provider response");
            }
            return SendResult.sent(ref);
        } catch (Exception ex) {
            log.warn("CRM WhatsApp send failed key={} to={}: {}", key, phone, ex.toString());
            return SendResult.failed(ex.getMessage());
        }
    }
}
