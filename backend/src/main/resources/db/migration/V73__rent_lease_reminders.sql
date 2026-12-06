-- Lease-end reminders and notice-to-vacate messages (SMS / WhatsApp), one row per lease + event + channel.
-- UNIQUE (lease_id, event_type, channel) keeps the daily job idempotent.

CREATE TABLE IF NOT EXISTS rent_lease_reminders (
    id          VARCHAR(36)  NOT NULL PRIMARY KEY,
    lease_id    VARCHAR(36)  NOT NULL REFERENCES rent_leases(id) ON DELETE CASCADE,
    event_type  VARCHAR(32)  NOT NULL,   -- LEASE_END_30D | LEASE_END_14D | LEASE_END_7D | LEASE_END_1D | NOTICE_yyyy-MM-dd
    channel     VARCHAR(16)  NOT NULL,   -- SMS | WHATSAPP
    recipient   VARCHAR(64)  NOT NULL,
    body        TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    sent_at     TIMESTAMPTZ,
    UNIQUE (lease_id, event_type, channel)
);

CREATE INDEX IF NOT EXISTS idx_rent_lease_reminders_lease  ON rent_lease_reminders (lease_id);
CREATE INDEX IF NOT EXISTS idx_rent_lease_reminders_unsent ON rent_lease_reminders (sent_at) WHERE sent_at IS NULL;
