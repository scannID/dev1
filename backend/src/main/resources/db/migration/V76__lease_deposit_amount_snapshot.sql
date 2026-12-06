-- Persist the security-deposit figure separately for accounting (not only a boolean).
ALTER TABLE rent_leases
    ADD COLUMN IF NOT EXISTS deposit_amount_snapshot BIGINT NOT NULL DEFAULT 0;

-- Existing leases that flagged deposit received: amount = one month of rent at assignment.
UPDATE rent_leases
SET deposit_amount_snapshot = monthly_amount_snapshot
WHERE security_deposit_received = TRUE
  AND deposit_amount_snapshot = 0
  AND monthly_amount_snapshot > 0;

-- Seed ledger RECEIVED rows so refunds can draw down a real balance.
INSERT INTO rent_deposit_ledger (
    id, lease_id, property_id, unit_id, tenant_id, entry_type, amount, note, created_at, created_by
)
SELECT
    gen_random_uuid()::text,
    l.id,
    u.property_id,
    l.unit_id,
    l.tenant_id,
    'RECEIVED',
    l.deposit_amount_snapshot,
    'Backfilled: security deposit recorded at assignment',
    NOW(),
    'system'
FROM rent_leases l
JOIN rent_units u ON u.id = l.unit_id
WHERE l.security_deposit_received = TRUE
  AND l.deposit_amount_snapshot > 0
  AND NOT EXISTS (
      SELECT 1 FROM rent_deposit_ledger e
      WHERE e.lease_id = l.id
        AND e.entry_type = 'RECEIVED'
  );
