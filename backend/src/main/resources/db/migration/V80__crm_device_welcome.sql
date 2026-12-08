-- Device-bound first-visit welcome offers (optional; merchant-controlled).
-- Phone membership remains optional for this path.

ALTER TABLE crm_offer_issuances
    ALTER COLUMN membership_id DROP NOT NULL;

ALTER TABLE crm_offer_issuances
    ADD COLUMN IF NOT EXISTS device_id VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_crm_issuances_device
    ON crm_offer_issuances (business_id, device_id, offer_id);
