-- Restaurant CRM overlay (phone-only identity). No email / birthday columns.

CREATE TABLE IF NOT EXISTS restaurant_customers (
    id                VARCHAR(36)  PRIMARY KEY,
    phone_normalized  VARCHAR(32)  NOT NULL UNIQUE,
    display_name      VARCHAR(255) NOT NULL DEFAULT '',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_customer_memberships (
    id                      VARCHAR(36)  PRIMARY KEY,
    customer_id             VARCHAR(36)  NOT NULL REFERENCES restaurant_customers(id) ON DELETE CASCADE,
    business_id             VARCHAR(64)  NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    first_order_at          TIMESTAMPTZ  NOT NULL,
    last_order_at           TIMESTAMPTZ  NOT NULL,
    order_count             INT          NOT NULL DEFAULT 1,
    marketing_consent       BOOLEAN      NOT NULL DEFAULT FALSE,
    marketing_opted_in_at   TIMESTAMPTZ,
    unsubscribed_at         TIMESTAMPTZ,
    referral_code           VARCHAR(24)  UNIQUE,
    referred_by_membership_id VARCHAR(36),
    loyalty_points_balance  INT          NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (customer_id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_rcm_business_last_order
    ON restaurant_customer_memberships (business_id, last_order_at DESC);
CREATE INDEX IF NOT EXISTS idx_rcm_business_consent
    ON restaurant_customer_memberships (business_id, marketing_consent);

CREATE TABLE IF NOT EXISTS crm_message_log (
    id              BIGSERIAL PRIMARY KEY,
    membership_id   VARCHAR(36)  NOT NULL REFERENCES restaurant_customer_memberships(id) ON DELETE CASCADE,
    business_id     VARCHAR(64)  NOT NULL,
    message_type    VARCHAR(64)  NOT NULL,
    channel         VARCHAR(16)  NOT NULL DEFAULT 'WHATSAPP',
    template_name   VARCHAR(128) NOT NULL DEFAULT '',
    status          VARCHAR(32)  NOT NULL DEFAULT 'QUEUED',
    provider_ref    VARCHAR(128) NOT NULL DEFAULT '',
    error_detail    TEXT         NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (membership_id, message_type, channel)
);

CREATE INDEX IF NOT EXISTS idx_crm_message_log_business
    ON crm_message_log (business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_offers (
    id              VARCHAR(36)  PRIMARY KEY,
    business_id     VARCHAR(64)  NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    offer_type      VARCHAR(32)  NOT NULL,
    title           VARCHAR(255) NOT NULL,
    description     TEXT         NOT NULL DEFAULT '',
    reward_kind     VARCHAR(32)  NOT NULL DEFAULT 'PERCENT_OFF',
    reward_value    INT          NOT NULL DEFAULT 0,
    expiry_days     INT          NOT NULL DEFAULT 7,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_offers_business
    ON crm_offers (business_id, offer_type);

CREATE TABLE IF NOT EXISTS crm_offer_issuances (
    id              VARCHAR(36)  PRIMARY KEY,
    offer_id        VARCHAR(36)  NOT NULL REFERENCES crm_offers(id) ON DELETE CASCADE,
    membership_id   VARCHAR(36)  NOT NULL REFERENCES restaurant_customer_memberships(id) ON DELETE CASCADE,
    business_id     VARCHAR(64)  NOT NULL,
    code            VARCHAR(32)  NOT NULL UNIQUE,
    status          VARCHAR(24)  NOT NULL DEFAULT 'ISSUED',
    expires_at      TIMESTAMPTZ  NOT NULL,
    issued_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    redeemed_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_crm_issuances_membership
    ON crm_offer_issuances (membership_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_issuances_business
    ON crm_offer_issuances (business_id, status);

CREATE TABLE IF NOT EXISTS crm_offer_redemptions (
    id              BIGSERIAL PRIMARY KEY,
    issuance_id     VARCHAR(36)  NOT NULL UNIQUE REFERENCES crm_offer_issuances(id) ON DELETE CASCADE,
    order_id        VARCHAR(64)  NOT NULL,
    redeemed_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    redeemed_by     VARCHAR(128) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS crm_loyalty_ledger (
    id              BIGSERIAL PRIMARY KEY,
    membership_id   VARCHAR(36)  NOT NULL REFERENCES restaurant_customer_memberships(id) ON DELETE CASCADE,
    business_id     VARCHAR(64)  NOT NULL,
    order_id        VARCHAR(64),
    delta_points    INT          NOT NULL,
    reason          VARCHAR(64)  NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (membership_id, order_id, reason)
);

CREATE INDEX IF NOT EXISTS idx_crm_loyalty_membership
    ON crm_loyalty_ledger (membership_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_campaigns (
    id              VARCHAR(36)  PRIMARY KEY,
    business_id     VARCHAR(64)  NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    title           VARCHAR(255) NOT NULL,
    body            TEXT         NOT NULL DEFAULT '',
    segment         VARCHAR(32)  NOT NULL DEFAULT 'CONSENTED',
    status          VARCHAR(24)  NOT NULL DEFAULT 'DRAFT',
    scheduled_at    TIMESTAMPTZ,
    sent_at         TIMESTAMPTZ,
    offer_id        VARCHAR(36),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_campaigns_business
    ON crm_campaigns (business_id, status);

CREATE TABLE IF NOT EXISTS crm_campaign_sends (
    id              BIGSERIAL PRIMARY KEY,
    campaign_id     VARCHAR(36)  NOT NULL REFERENCES crm_campaigns(id) ON DELETE CASCADE,
    membership_id   VARCHAR(36)  NOT NULL REFERENCES restaurant_customer_memberships(id) ON DELETE CASCADE,
    status          VARCHAR(24)  NOT NULL DEFAULT 'QUEUED',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (campaign_id, membership_id)
);

ALTER TABLE businesses
    ADD COLUMN IF NOT EXISTS google_review_url VARCHAR(2000) NOT NULL DEFAULT '';
