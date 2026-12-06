-- Scope tenant-facing maintenance to the submitting tenancy so a reassigned
-- unit QR does not show the previous tenant's open requests.
ALTER TABLE rent_maintenance_requests
    ADD COLUMN IF NOT EXISTS tenant_id VARCHAR(36);

CREATE INDEX IF NOT EXISTS idx_rent_maint_tenant
    ON rent_maintenance_requests (tenant_id);
