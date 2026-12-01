-- Rent ops features: viewings pause/fee, lease notice + renewal, maintenance kanban,
-- charge types + collections tracking, deposit ledger, viewing leads, move-in/out checklists.

-- ── Property: pause viewings + configurable viewing fee ─────────────────────
ALTER TABLE rent_properties
    ADD COLUMN IF NOT EXISTS viewings_paused BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS viewing_fee_ugx BIGINT  NOT NULL DEFAULT 5000;

-- ── Lease: notice to vacate + renewal chain ─────────────────────────────────
ALTER TABLE rent_leases
    ADD COLUMN IF NOT EXISTS notice_given_at       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS notice_effective_date DATE,
    ADD COLUMN IF NOT EXISTS renewed_from_lease_id VARCHAR(36);

-- ── Maintenance: kanban assignee + ordering ─────────────────────────────────
ALTER TABLE rent_maintenance_requests
    ADD COLUMN IF NOT EXISTS assignee_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS board_order   INTEGER NOT NULL DEFAULT 0;

-- ── Charges: type/label for utilities & other charges + collections tracking
ALTER TABLE rent_charges
    ADD COLUMN IF NOT EXISTS charge_type       VARCHAR(16) NOT NULL DEFAULT 'RENT',
    ADD COLUMN IF NOT EXISTS label             VARCHAR(255),
    ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS collections_note  TEXT;

-- ── Deposit ledger ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rent_deposit_ledger (
    id          VARCHAR(36)  NOT NULL PRIMARY KEY,
    lease_id    VARCHAR(36),
    property_id VARCHAR(36)  NOT NULL,
    unit_id     VARCHAR(36)  NOT NULL,
    tenant_id   VARCHAR(36),
    entry_type  VARCHAR(16)  NOT NULL,   -- RECEIVED | DEDUCTION | REFUND
    amount      BIGINT       NOT NULL,
    note        VARCHAR(1000),
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by  VARCHAR(255)
);
CREATE INDEX IF NOT EXISTS idx_rent_deposit_ledger_unit     ON rent_deposit_ledger (unit_id, created_at);
CREATE INDEX IF NOT EXISTS idx_rent_deposit_ledger_property ON rent_deposit_ledger (property_id);

-- ── Vacancy pipeline ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rent_viewing_leads (
    id          VARCHAR(36)  NOT NULL PRIMARY KEY,
    property_id VARCHAR(36)  NOT NULL,
    unit_id     VARCHAR(36),
    phone       VARCHAR(32)  NOT NULL,
    name        VARCHAR(255),
    status      VARCHAR(16)  NOT NULL DEFAULT 'INTERESTED', -- INTERESTED|SCHEDULED|APPLIED|ACCEPTED|REJECTED|PAID_VIEW
    notes       VARCHAR(2000),
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rent_viewing_leads_property ON rent_viewing_leads (property_id, updated_at);

-- ── Move-in / move-out checklists ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rent_checklists (
    id             VARCHAR(36) NOT NULL PRIMARY KEY,
    checklist_type VARCHAR(16) NOT NULL,   -- MOVE_IN | MOVE_OUT
    lease_id       VARCHAR(36) NOT NULL,
    property_id    VARCHAR(36) NOT NULL,
    unit_id        VARCHAR(36) NOT NULL,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_rent_checklists_lease_type UNIQUE (lease_id, checklist_type)
);

CREATE TABLE IF NOT EXISTS rent_checklist_items (
    id           VARCHAR(36)  NOT NULL PRIMARY KEY,
    checklist_id VARCHAR(36)  NOT NULL,
    label        VARCHAR(255) NOT NULL,
    done         BOOLEAN      NOT NULL DEFAULT FALSE,
    sort_order   INTEGER      NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_rent_checklist_items_checklist ON rent_checklist_items (checklist_id, sort_order);
