-- V82: Business Registration Number (BRN) on rent manager KYC.
-- Safe if V81 already included this column (IF NOT EXISTS).

ALTER TABLE rent_accounts
    ADD COLUMN IF NOT EXISTS business_registration_number VARCHAR(64);
