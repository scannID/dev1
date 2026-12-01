package com.scanny.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * A prospective tenant tracked through the vacancy pipeline.
 *
 * <p>{@code status}: INTERESTED → SCHEDULED → APPLIED → ACCEPTED | REJECTED,
 * or {@code PAID_VIEW} when the lead paid the viewing fee.
 */
@Entity
@Table(name = "rent_viewing_leads")
public class RentViewingLead {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "property_id", nullable = false, length = 36)
    private String propertyId;

    @Column(name = "unit_id", length = 36)
    private String unitId;

    @Column(nullable = false, length = 32)
    private String phone;

    @Column(length = 255)
    private String name;

    @Column(nullable = false, length = 16)
    private String status = "INTERESTED";

    @Column(length = 2000)
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    // ── Getters / setters ────────────────────────────────────────────────────

    public String getId()                        { return id; }
    public void setId(String id)                 { this.id = id; }

    public String getPropertyId()                { return propertyId; }
    public void setPropertyId(String p)          { this.propertyId = p; }

    public String getUnitId()                    { return unitId; }
    public void setUnitId(String u)              { this.unitId = u; }

    public String getPhone()                     { return phone; }
    public void setPhone(String p)               { this.phone = p; }

    public String getName()                      { return name; }
    public void setName(String n)                { this.name = n; }

    public String getStatus()                    { return status; }
    public void setStatus(String s)              { this.status = s; }

    public String getNotes()                     { return notes; }
    public void setNotes(String n)               { this.notes = n; }

    public Instant getCreatedAt()                { return createdAt; }
    public void setCreatedAt(Instant t)          { this.createdAt = t; }

    public Instant getUpdatedAt()                { return updatedAt; }
    public void setUpdatedAt(Instant t)          { this.updatedAt = t; }
}
