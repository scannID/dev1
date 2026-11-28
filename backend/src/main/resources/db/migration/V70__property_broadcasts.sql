-- Property Manager Broadcast System
-- Allows property managers to send announcements to tenants

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Property Broadcasts Table
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE property_broadcasts (
    id VARCHAR(36) PRIMARY KEY,
    property_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    priority VARCHAR(16) NOT NULL DEFAULT 'INFO',
    send_whatsapp BOOLEAN NOT NULL DEFAULT FALSE,
    send_email BOOLEAN NOT NULL DEFAULT FALSE,
    scheduled_for TIMESTAMP,
    sent_at TIMESTAMP,
    target_audience VARCHAR(32) NOT NULL DEFAULT 'ALL',
    target_units TEXT,
    recipients_count INT NOT NULL DEFAULT 0,
    read_count INT NOT NULL DEFAULT 0,
    cancelled BOOLEAN NOT NULL DEFAULT FALSE,
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP,
    
    CONSTRAINT fk_property_broadcasts_property
        FOREIGN KEY (property_id)
        REFERENCES rent_properties(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_property_broadcasts_property ON property_broadcasts(property_id);
CREATE INDEX idx_property_broadcasts_sent_at ON property_broadcasts(sent_at);
CREATE INDEX idx_property_broadcasts_scheduled ON property_broadcasts(scheduled_for) WHERE sent_at IS NULL AND cancelled = FALSE;

COMMENT ON TABLE property_broadcasts IS 'Broadcast messages from property managers to tenants';
COMMENT ON COLUMN property_broadcasts.priority IS 'INFO, IMPORTANT, or URGENT';
COMMENT ON COLUMN property_broadcasts.target_audience IS 'ALL, OVERDUE, or UNIT_IDS';
COMMENT ON COLUMN property_broadcasts.target_units IS 'Comma-separated unit IDs if target_audience = UNIT_IDS';

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Property Broadcast Receipts Table
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE property_broadcast_receipts (
    id VARCHAR(36) PRIMARY KEY,
    broadcast_id VARCHAR(36) NOT NULL,
    tenant_id VARCHAR(36) NOT NULL,
    sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP,
    delivery_channel VARCHAR(32) NOT NULL DEFAULT 'IN_APP',
    delivery_error VARCHAR(500),
    
    CONSTRAINT fk_broadcast_receipts_broadcast
        FOREIGN KEY (broadcast_id)
        REFERENCES property_broadcasts(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_broadcast_receipts_tenant
        FOREIGN KEY (tenant_id)
        REFERENCES rent_tenants(id)
        ON DELETE CASCADE,
    CONSTRAINT uk_broadcast_tenant UNIQUE (broadcast_id, tenant_id)
);

CREATE INDEX idx_broadcast_receipts_broadcast ON property_broadcast_receipts(broadcast_id);
CREATE INDEX idx_broadcast_receipts_tenant ON property_broadcast_receipts(tenant_id);
CREATE INDEX idx_broadcast_receipts_read ON property_broadcast_receipts(broadcast_id, read_at);

COMMENT ON TABLE property_broadcast_receipts IS 'Tracks which tenants received and read each broadcast';
COMMENT ON COLUMN property_broadcast_receipts.delivery_channel IS 'IN_APP, WHATSAPP, or EMAIL';

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Extend Platform Broadcasts for Property Managers
-- ═══════════════════════════════════════════════════════════════════════════

-- Add target_audience column to platform_broadcasts to support property managers
ALTER TABLE platform_broadcasts
ADD COLUMN IF NOT EXISTS target_audience VARCHAR(32) NOT NULL DEFAULT 'MERCHANTS';

COMMENT ON COLUMN platform_broadcasts.target_audience IS 'MERCHANTS, PROPERTY_MANAGERS, or ALL';

-- Update existing broadcasts to target merchants
UPDATE platform_broadcasts
SET target_audience = 'MERCHANTS'
WHERE target_audience = 'MERCHANTS'
   OR target_audience IS NULL;

CREATE INDEX IF NOT EXISTS idx_platform_broadcasts_target_audience
    ON platform_broadcasts(target_audience, status, published_at);
