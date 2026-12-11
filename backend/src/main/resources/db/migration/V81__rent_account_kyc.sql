-- V81: KYC / payout fields on rent_accounts for admin-created property managers.
-- Commission cut is paid to the bank or MoMo destination collected at onboarding.

ALTER TABLE rent_accounts
    ADD COLUMN IF NOT EXISTS contact_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS national_id_number VARCHAR(32),
    ADD COLUMN IF NOT EXISTS business_registration_number VARCHAR(64),
    ADD COLUMN IF NOT EXISTS business_address VARCHAR(512),
    ADD COLUMN IF NOT EXISTS city VARCHAR(128),
    ADD COLUMN IF NOT EXISTS payout_type VARCHAR(20) NOT NULL DEFAULT 'MOBILE_MONEY',
    ADD COLUMN IF NOT EXISTS momo_provider VARCHAR(32),
    ADD COLUMN IF NOT EXISTS momo_number VARCHAR(64),
    ADD COLUMN IF NOT EXISTS momo_account_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(64),
    ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(100),
    ADD COLUMN IF NOT EXISTS commission_percent INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS kyc_notes TEXT;
