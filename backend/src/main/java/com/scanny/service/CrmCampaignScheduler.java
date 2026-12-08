package com.scanny.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class CrmCampaignScheduler {

    private static final Logger log = LoggerFactory.getLogger(CrmCampaignScheduler.class);

    private final CrmCampaignService campaignService;

    public CrmCampaignScheduler(CrmCampaignService campaignService) {
        this.campaignService = campaignService;
    }

    @Scheduled(cron = "${scanny.crm.campaign.cron:0 */5 * * * *}")
    public void sendScheduledCampaigns() {
        int n = campaignService.sendDueScheduled();
        if (n > 0) {
            log.info("CRM dispatched {} scheduled campaigns", n);
        }
    }
}
