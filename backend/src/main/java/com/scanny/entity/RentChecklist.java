package com.scanny.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * A move-in or move-out checklist for a lease. At most one per
 * ({@code leaseId}, {@code checklistType}); items live in {@link RentChecklistItem}.
 */
@Entity
@Table(
    name = "rent_checklists",
    uniqueConstraints = @UniqueConstraint(columnNames = {"lease_id", "checklist_type"})
)
public class RentChecklist {

    @Id
    @Column(length = 36)
    private String id;

    /** MOVE_IN | MOVE_OUT */
    @Column(name = "checklist_type", nullable = false, length = 16)
    private String checklistType;

    @Column(name = "lease_id", nullable = false, length = 36)
    private String leaseId;

    @Column(name = "property_id", nullable = false, length = 36)
    private String propertyId;

    @Column(name = "unit_id", nullable = false, length = 36)
    private String unitId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    // ── Getters / setters ────────────────────────────────────────────────────

    public String getId()                        { return id; }
    public void setId(String id)                 { this.id = id; }

    public String getChecklistType()             { return checklistType; }
    public void setChecklistType(String t)       { this.checklistType = t; }

    public String getLeaseId()                   { return leaseId; }
    public void setLeaseId(String l)             { this.leaseId = l; }

    public String getPropertyId()                { return propertyId; }
    public void setPropertyId(String p)          { this.propertyId = p; }

    public String getUnitId()                    { return unitId; }
    public void setUnitId(String u)              { this.unitId = u; }

    public Instant getCreatedAt()                { return createdAt; }
    public void setCreatedAt(Instant t)          { this.createdAt = t; }
}
