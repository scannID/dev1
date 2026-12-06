-- Notice to vacate must include a reason the tenant can see.
ALTER TABLE rent_leases ADD COLUMN IF NOT EXISTS notice_reason VARCHAR(1000);

-- Maintenance assignee contact for the tenant UI.
ALTER TABLE rent_maintenance_requests ADD COLUMN IF NOT EXISTS assignee_phone VARCHAR(32);
