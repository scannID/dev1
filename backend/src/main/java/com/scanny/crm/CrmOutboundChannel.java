package com.scanny.crm;

import java.util.List;

/**
 * Outbound messaging channel for restaurant CRM.
 * WhatsApp is primary; SMS can be plugged in later behind the same interface.
 */
public interface CrmOutboundChannel {

    String id();

    boolean isAvailable();

    /**
     * Send a templated CRM message. Implementations must not treat free-form
     * silent skips as success — return a result with status SENT, FAILED, or SKIPPED.
     *
     * @param templateKey logical key ({@link CrmWhatsAppTemplates}) or Meta template alias
     * @param bodyParams  ordered body variables for the Meta template ({{1}}, {{2}}, …)
     * @param bodyPreview human-readable preview for logs / sample-template fallback
     */
    SendResult sendTemplate(String toPhone, String templateKey, List<String> bodyParams, String bodyPreview);

    record SendResult(String status, String providerRef, String detail) {
        public static SendResult sent(String providerRef) {
            return new SendResult("SENT", providerRef != null ? providerRef : "", "");
        }

        public static SendResult skipped(String detail) {
            return new SendResult("SKIPPED", "", detail != null ? detail : "");
        }

        public static SendResult failed(String detail) {
            return new SendResult("FAILED", "", detail != null ? detail : "");
        }
    }
}
