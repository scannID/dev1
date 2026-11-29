-- Track whether security deposit was received at tenant assignment.
ALTER TABLE rent_leases
    ADD COLUMN IF NOT EXISTS security_deposit_received BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS prepaid_months SMALLINT NOT NULL DEFAULT 0;
