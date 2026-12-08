package com.scanny.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * H2 file DBs skip Flyway; Hibernate update can miss new columns on existing files.
 * Ensure catalog discount column exists before the app serves traffic.
 */
@Component
@Profile("h2")
@Order(-10)
public class H2CatalogDiscountSchemaRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(H2CatalogDiscountSchemaRunner.class);

    private final JdbcTemplate jdbcTemplate;

    public H2CatalogDiscountSchemaRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        jdbcTemplate.execute(
            "ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS discount_percent INT NOT NULL DEFAULT 0"
        );
        ensureColumn("orders", "subtotal", "INT NOT NULL DEFAULT 0");
        ensureColumn("orders", "service_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("orders", "pso_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("orders", "platform_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("orders", "merchant_payout", "INT NOT NULL DEFAULT 0");
        ensureColumn("orders", "merchant_momo_destination", "VARCHAR(64) NOT NULL DEFAULT ''");
        ensureColumn("payment_intents", "subtotal", "INT NOT NULL DEFAULT 0");
        ensureColumn("payment_intents", "service_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("payment_intents", "pso_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("payment_intents", "platform_fee", "INT NOT NULL DEFAULT 0");
        ensureColumn("payment_intents", "merchant_payout", "INT NOT NULL DEFAULT 0");
        ensureColumn("payment_intents", "merchant_momo_destination", "VARCHAR(64) NOT NULL DEFAULT ''");
        ensureColumn("payment_intents", "scanny_fee_destination", "VARCHAR(64) NOT NULL DEFAULT ''");

        // New columns added to existing entities — must be pre-created with defaults so
        // Hibernate's UPDATE DDL (which can't add NOT NULL columns to populated tables) is a no-op.
        ensureColumn("businesses", "geo_query", "VARCHAR(255) NOT NULL DEFAULT ''");
        ensureColumn("businesses", "google_review_url", "VARCHAR(2000) NOT NULL DEFAULT ''");
        ensureColumn("admin_users", "pending", "BOOLEAN NOT NULL DEFAULT TRUE");

        // Broadcast audience (also patched pre-Hibernate; keep here as safety net)
        ensureColumn("platform_broadcasts", "target_audience", "VARCHAR(32) NOT NULL DEFAULT 'MERCHANTS'");
        ensureColumn("property_broadcasts", "target_audience", "VARCHAR(32) NOT NULL DEFAULT 'ALL'");
        ensureColumn("property_broadcasts", "target_units", "VARCHAR(2000)");
        ensureColumn("orders", "payment_method", "VARCHAR(16) NOT NULL DEFAULT 'MOMO'");
        ensureColumn("orders", "cogs_total", "INTEGER NOT NULL DEFAULT 0");

        // ── Rent model extensions (V59) ───────────────────────────────────────
        // Flyway is disabled on H2; manually ensure new rent columns exist.
        ensureColumn("rent_units",      "due_day_of_month",       "SMALLINT NOT NULL DEFAULT 5");
        ensureColumn("rent_units",      "grace_period_days",      "SMALLINT NOT NULL DEFAULT 0");
        ensureColumn("rent_properties", "timezone",               "VARCHAR(64) NOT NULL DEFAULT 'Africa/Kampala'");
        ensureColumn("rent_properties", "partial_payment_allowed","BOOLEAN NOT NULL DEFAULT TRUE");
        ensureColumn("rent_properties", "min_payment_amount",     "INTEGER NOT NULL DEFAULT 0");
        ensureColumn("rent_tenants",    "lease_end",              "DATE");

        // ── Rent fee fields (V65) ─────────────────────────────────────────────
        ensureColumn("rent_properties", "late_fee_type",          "VARCHAR(16) NOT NULL DEFAULT 'NONE'");
        ensureColumn("rent_properties", "late_fee_amount",        "BIGINT NOT NULL DEFAULT 0");
        ensureColumn("rent_properties", "platform_fee_override",  "BIGINT NOT NULL DEFAULT 0");

        // ── Lease prepaid / deposit (V71) ─────────────────────────────────────
        ensureColumn("rent_leases", "security_deposit_received", "BOOLEAN NOT NULL DEFAULT FALSE");
        ensureColumn("rent_leases", "prepaid_months", "SMALLINT NOT NULL DEFAULT 0");

        // ── Rent ops features (V72) ───────────────────────────────────────────
        ensureColumn("rent_properties", "viewings_paused", "BOOLEAN NOT NULL DEFAULT FALSE");
        ensureColumn("rent_properties", "viewing_fee_ugx", "BIGINT NOT NULL DEFAULT 5000");

        ensureColumn("rent_leases", "notice_given_at", "TIMESTAMP(6) WITH TIME ZONE");
        ensureColumn("rent_leases", "notice_effective_date", "DATE");
        ensureColumn("rent_leases", "renewed_from_lease_id", "VARCHAR(36)");

        ensureColumn("rent_maintenance_requests", "assignee_name", "VARCHAR(255)");
        ensureColumn("rent_maintenance_requests", "board_order", "INTEGER NOT NULL DEFAULT 0");

        ensureColumn("rent_charges", "charge_type", "VARCHAR(16) NOT NULL DEFAULT 'RENT'");
        ensureColumn("rent_charges", "label", "VARCHAR(255)");
        ensureColumn("rent_charges", "last_contacted_at", "TIMESTAMP(6) WITH TIME ZONE");
        ensureColumn("rent_charges", "collections_note", "CLOB");

        // Normally created by Hibernate ddl-auto=update; kept here as a safety net.
        jdbcTemplate.execute("""
            CREATE TABLE IF NOT EXISTS rent_deposit_ledger (
                id          VARCHAR(36)  NOT NULL PRIMARY KEY,
                lease_id    VARCHAR(36),
                property_id VARCHAR(36)  NOT NULL,
                unit_id     VARCHAR(36)  NOT NULL,
                tenant_id   VARCHAR(36),
                entry_type  VARCHAR(16)  NOT NULL,
                amount      BIGINT       NOT NULL,
                note        VARCHAR(1000),
                created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
                created_by  VARCHAR(255)
            )
            """);
        jdbcTemplate.execute("""
            CREATE TABLE IF NOT EXISTS rent_viewing_leads (
                id          VARCHAR(36)  NOT NULL PRIMARY KEY,
                property_id VARCHAR(36)  NOT NULL,
                unit_id     VARCHAR(36),
                phone       VARCHAR(32)  NOT NULL,
                name        VARCHAR(255),
                status      VARCHAR(16)  NOT NULL,
                notes       VARCHAR(2000),
                created_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL,
                updated_at  TIMESTAMP(6) WITH TIME ZONE NOT NULL
            )
            """);
        jdbcTemplate.execute("""
            CREATE TABLE IF NOT EXISTS rent_checklists (
                id             VARCHAR(36)  NOT NULL PRIMARY KEY,
                checklist_type VARCHAR(16)  NOT NULL,
                lease_id       VARCHAR(36)  NOT NULL,
                property_id    VARCHAR(36)  NOT NULL,
                unit_id        VARCHAR(36)  NOT NULL,
                created_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL,
                CONSTRAINT uq_rent_checklists_lease_type UNIQUE (lease_id, checklist_type)
            )
            """);
        jdbcTemplate.execute("""
            CREATE TABLE IF NOT EXISTS rent_checklist_items (
                id           VARCHAR(36)  NOT NULL PRIMARY KEY,
                checklist_id VARCHAR(36)  NOT NULL,
                label        VARCHAR(255) NOT NULL,
                done         BOOLEAN      NOT NULL DEFAULT FALSE,
                sort_order   INTEGER      NOT NULL DEFAULT 0
            )
            """);

        // ── Fix BusinessType enum casing ──────────────────────────────────────
        // Old H2 data has PascalCase values (e.g. 'Hotel', 'Restaurant').
        // The enum now uses UPPER_CASE. Normalise once so findAll() doesn't crash.
        jdbcTemplate.execute("UPDATE businesses SET type = UPPER(type) WHERE type != UPPER(type)");
        jdbcTemplate.execute("UPDATE merchants SET business_type = UPPER(business_type) WHERE business_type IS NOT NULL AND business_type != UPPER(business_type)");

        log.info("Ensured catalog discount + fee-split columns exist (H2)");
    }

    private void ensureColumn(String table, String column, String definition) {
        jdbcTemplate.execute("ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS " + column + " " + definition);
    }
}
