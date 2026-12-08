package com.scanny.service;

import com.scanny.crm.CrmOutboundChannel;
import com.scanny.crm.CrmWhatsAppTemplates;
import com.scanny.crm.WhatsAppCrmOutboundChannel;
import com.scanny.entity.CrmMessageLog;
import com.scanny.entity.RestaurantCustomerMembership;
import com.scanny.repository.CrmMessageLogRepository;
import com.scanny.repository.RestaurantCustomerMembershipRepository;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmMessagingService {

    public static final String TYPE_WELCOME = "WELCOME_OFFER";
    public static final String TYPE_FEEDBACK = "POST_ORDER_FEEDBACK";
    public static final String TYPE_UNUSED_OFFER = "UNUSED_OFFER_REMINDER";
    public static final String TYPE_WINBACK = "WINBACK";
    public static final String TYPE_CAMPAIGN = "CAMPAIGN";
    public static final String TYPE_HISTORY_OTP = "HISTORY_OTP";

    private static final Logger log = LoggerFactory.getLogger(CrmMessagingService.class);

    private final CrmMessageLogRepository messageLogRepository;
    private final RestaurantCustomerMembershipRepository membershipRepository;
    private final WhatsAppCrmOutboundChannel whatsAppChannel;
    private final List<CrmOutboundChannel> channels;

    public CrmMessagingService(
            CrmMessageLogRepository messageLogRepository,
            RestaurantCustomerMembershipRepository membershipRepository,
            WhatsAppCrmOutboundChannel whatsAppChannel,
            List<CrmOutboundChannel> channels
    ) {
        this.messageLogRepository = messageLogRepository;
        this.membershipRepository = membershipRepository;
        this.whatsAppChannel = whatsAppChannel;
        this.channels = channels;
    }

    @Transactional
    public boolean sendIfConsented(
            RestaurantCustomerMembership membership,
            String messageType,
            String templateKey,
            List<String> bodyParams,
            String bodyPreview,
            boolean requireConsent
    ) {
        if (membership == null) {
            return false;
        }
        if (requireConsent && !membership.canReceiveMarketing()) {
            log.debug("CRM skip {} — no consent for membership {}", messageType, membership.getId());
            return false;
        }
        boolean allowRepeat = TYPE_HISTORY_OTP.equals(messageType)
                || (messageType != null && (
                messageType.startsWith(TYPE_CAMPAIGN) || messageType.startsWith("GIFT:")
        ));
        if (!allowRepeat && messageLogRepository.existsByMembershipIdAndMessageTypeAndChannel(
                membership.getId(), messageType, whatsAppChannel.id()
        )) {
            log.debug("CRM skip {} — already sent to membership {}", messageType, membership.getId());
            return false;
        }

        String key = CrmWhatsAppTemplates.normalizeKey(templateKey);
        CrmOutboundChannel.SendResult result = whatsAppChannel.sendTemplate(
                membership.getCustomer().getPhoneNormalized(),
                key,
                bodyParams != null ? bodyParams : List.of(),
                bodyPreview
        );

        CrmMessageLog entry = new CrmMessageLog();
        entry.setMembershipId(membership.getId());
        entry.setBusinessId(membership.getBusinessId());
        entry.setMessageType(messageType);
        entry.setChannel(whatsAppChannel.id());
        entry.setTemplateName(key);
        entry.setStatus(result.status());
        entry.setProviderRef(result.providerRef());
        entry.setErrorDetail(result.detail());
        entry.setCreatedAt(Instant.now());
        try {
            messageLogRepository.save(entry);
        } catch (Exception ex) {
            // Unique constraint race — treat as already sent.
            log.debug("CRM message log race for {} / {}: {}", membership.getId(), messageType, ex.getMessage());
        }
        return "SENT".equals(result.status());
    }

    @Transactional
    public boolean sendHistoryOtp(String phoneNormalized, String code) {
        // OTP is transactional identity, not marketing — consent not required.
        CrmOutboundChannel.SendResult result = whatsAppChannel.sendTemplate(
                phoneNormalized,
                CrmWhatsAppTemplates.HISTORY_OTP,
                List.of(code != null ? code : ""),
                "Your Kode verification code is " + code
        );
        // Local dry-run (SKIPPED) still unlocks history; live requires SENT.
        return "SENT".equals(result.status()) || "SKIPPED".equals(result.status());
    }

    @Transactional(readOnly = true)
    public RestaurantCustomerMembership requireMembership(String membershipId) {
        return membershipRepository.findById(membershipId).orElse(null);
    }

    public List<CrmOutboundChannel> channels() {
        return channels;
    }

    static String displayName(RestaurantCustomerMembership membership) {
        if (membership == null || membership.getCustomer() == null) {
            return "there";
        }
        String name = membership.getCustomer().getDisplayName();
        return name == null || name.isBlank() ? "there" : name.trim();
    }
}
