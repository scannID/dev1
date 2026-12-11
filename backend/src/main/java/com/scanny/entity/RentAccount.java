package com.scanny.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.ColumnDefault;

/**
 * A Scanny rent account — used by property managers and/or property owners
 * to log in to the rent dashboard.
 *
 * <p>Authentication is Keycloak-based: the holder signs in via the shared
 * {@code scanny} realm with the {@code RENT_MANAGER} realm role.  The
 * {@code keycloakUserId} column (UUID) is the stable link between the Keycloak
 * user and this record — exactly the same pattern as {@code Merchant}.
 *
 * <p>The legacy {@code accessKey} ("RAK-XXXXXXXX") is kept for now so that
 * existing rows / public pay-page token resolution still works, but it is no
 * longer used for dashboard authentication.
 */
@Entity
@Table(name = "rent_accounts")
public class RentAccount {

    @Id
    @Column(length = 36)
    private String id;

    /**
     * Keycloak user UUID — the {@code sub} claim from the JWT.
     * Nullable for rows that pre-date the Keycloak migration; populated on
     * first login via the email-link fallback.
     */
    @Column(name = "keycloak_user_id", unique = true)
    private UUID keycloakUserId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, length = 255, unique = true)
    private String email;

    @Column(nullable = false, length = 32)
    private String phone = "";

    /** Primary contact person at the company (KYC). */
    @Column(name = "contact_name", length = 255)
    private String contactName;

    /** Uganda National ID (NIN) of the authorised contact / director. */
    @Column(name = "national_id_number", length = 32)
    private String nationalIdNumber;

    /** URSB Business Registration Number (BRN) — required for legitimate companies. */
    @Column(name = "business_registration_number", length = 64)
    private String businessRegistrationNumber;

    @Column(name = "business_address", length = 512)
    private String businessAddress;

    @Column(length = 128)
    private String city;

    /**
     * Where platform commission/cut is paid: {@code MOBILE_MONEY} or {@code BANK_ACCOUNT}.
     */
    @Column(name = "payout_type", nullable = false, length = 20)
    @ColumnDefault("'MOBILE_MONEY'")
    private String payoutType = "MOBILE_MONEY";

    @Column(name = "momo_provider", length = 32)
    private String momoProvider;

    @Column(name = "momo_number", length = 64)
    private String momoNumber;

    @Column(name = "momo_account_name", length = 255)
    private String momoAccountName;

    @Column(name = "bank_name", length = 100)
    private String bankName;

    @Column(name = "bank_account_number", length = 64)
    private String bankAccountNumber;

    @Column(name = "bank_account_name", length = 255)
    private String bankAccountName;

    @Column(name = "bank_branch", length = 100)
    private String bankBranch;

    /**
     * Manager's share of the platform fee / commission (0–100).
     * Platform keeps the remainder. Default 0 = platform keeps 100%.
     */
    @Column(name = "commission_percent", nullable = false)
    @ColumnDefault("0")
    private int commissionPercent = 0;

    @Column(name = "kyc_notes", columnDefinition = "TEXT")
    private String kycNotes;

    /**
     * Legacy access key — retained for backward compatibility with deep-link
     * dashboard URLs and the public pay-page token resolution.  Not used for
     * Keycloak-authenticated requests.
     */
    @Column(name = "access_key", nullable = false, unique = true, length = 64)
    private String accessKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "created_by", length = 255)
    private String createdBy = "system";

    @Column(name = "updated_at")
    private Instant updatedAt;

    // ── Getters / setters ────────────────────────────────────────────────────

    public String getId()                        { return id; }
    public void setId(String id)                 { this.id = id; }

    public UUID getKeycloakUserId()              { return keycloakUserId; }
    public void setKeycloakUserId(UUID k)        { this.keycloakUserId = k; }

    public String getName()                      { return name; }
    public void setName(String n)                { this.name = n; }

    public String getEmail()                     { return email; }
    public void setEmail(String e)               { this.email = e; }

    public String getPhone()                     { return phone; }
    public void setPhone(String p)               { this.phone = p != null ? p : ""; }

    public String getContactName()               { return contactName; }
    public void setContactName(String v)         { this.contactName = v; }

    public String getNationalIdNumber()          { return nationalIdNumber; }
    public void setNationalIdNumber(String v)    { this.nationalIdNumber = v; }

    public String getBusinessRegistrationNumber()       { return businessRegistrationNumber; }
    public void setBusinessRegistrationNumber(String v) { this.businessRegistrationNumber = v; }

    public String getBusinessAddress()           { return businessAddress; }
    public void setBusinessAddress(String v)     { this.businessAddress = v; }

    public String getCity()                      { return city; }
    public void setCity(String v)                { this.city = v; }

    public String getPayoutType()                { return payoutType; }
    public void setPayoutType(String v)          { this.payoutType = v != null && !v.isBlank() ? v : "MOBILE_MONEY"; }

    public String getMomoProvider()              { return momoProvider; }
    public void setMomoProvider(String v)        { this.momoProvider = v; }

    public String getMomoNumber()                { return momoNumber; }
    public void setMomoNumber(String v)          { this.momoNumber = v; }

    public String getMomoAccountName()           { return momoAccountName; }
    public void setMomoAccountName(String v)     { this.momoAccountName = v; }

    public String getBankName()                  { return bankName; }
    public void setBankName(String v)            { this.bankName = v; }

    public String getBankAccountNumber()         { return bankAccountNumber; }
    public void setBankAccountNumber(String v)   { this.bankAccountNumber = v; }

    public String getBankAccountName()           { return bankAccountName; }
    public void setBankAccountName(String v)     { this.bankAccountName = v; }

    public String getBankBranch()                { return bankBranch; }
    public void setBankBranch(String v)          { this.bankBranch = v; }

    public int getCommissionPercent()            { return commissionPercent; }
    public void setCommissionPercent(int v)      { this.commissionPercent = Math.max(0, Math.min(100, v)); }

    public String getKycNotes()                  { return kycNotes; }
    public void setKycNotes(String v)            { this.kycNotes = v; }

    public String getAccessKey()                 { return accessKey; }
    public void setAccessKey(String k)           { this.accessKey = k; }

    public Instant getCreatedAt()                { return createdAt; }
    public void setCreatedAt(Instant t)          { this.createdAt = t; }

    public String getCreatedBy()                 { return createdBy; }
    public void setCreatedBy(String by)          { this.createdBy = by != null ? by : "system"; }

    public Instant getUpdatedAt()                { return updatedAt; }
    public void setUpdatedAt(Instant t)          { this.updatedAt = t; }
}
