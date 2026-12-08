package com.scanny.crm;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class CrmWhatsAppTemplatesTest {

    @Test
    void normalizesAliasesToStableKeys() {
        assertEquals(CrmWhatsAppTemplates.WELCOME, CrmWhatsAppTemplates.normalizeKey("crm_welcome"));
        assertEquals(CrmWhatsAppTemplates.FEEDBACK, CrmWhatsAppTemplates.normalizeKey("FEEDBACK"));
        assertEquals(CrmWhatsAppTemplates.UNUSED_OFFER, CrmWhatsAppTemplates.normalizeKey("crm_unused_offer"));
        assertEquals(CrmWhatsAppTemplates.WINBACK, CrmWhatsAppTemplates.normalizeKey("winback"));
        assertEquals(CrmWhatsAppTemplates.CAMPAIGN, CrmWhatsAppTemplates.normalizeKey("crm_campaign"));
        assertEquals(CrmWhatsAppTemplates.HISTORY_OTP, CrmWhatsAppTemplates.normalizeKey("crm_history_otp"));
    }

    @Test
    void blankDefaultsToWelcome() {
        assertEquals(CrmWhatsAppTemplates.WELCOME, CrmWhatsAppTemplates.normalizeKey(null));
        assertEquals(CrmWhatsAppTemplates.WELCOME, CrmWhatsAppTemplates.normalizeKey("  "));
    }
}
