package com.scanny.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A single tick-box line on a {@link RentChecklist}. */
@Entity
@Table(name = "rent_checklist_items")
public class RentChecklistItem {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "checklist_id", nullable = false, length = 36)
    private String checklistId;

    @Column(nullable = false, length = 255)
    private String label;

    @Column(nullable = false)
    private boolean done = false;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    // ── Getters / setters ────────────────────────────────────────────────────

    public String getId()                        { return id; }
    public void setId(String id)                 { this.id = id; }

    public String getChecklistId()               { return checklistId; }
    public void setChecklistId(String c)         { this.checklistId = c; }

    public String getLabel()                     { return label; }
    public void setLabel(String l)               { this.label = l; }

    public boolean isDone()                      { return done; }
    public void setDone(boolean d)               { this.done = d; }

    public int getSortOrder()                    { return sortOrder; }
    public void setSortOrder(int s)              { this.sortOrder = s; }
}
