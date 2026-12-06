package com.scanny.model.enums;

/**
 * Property access roles — mirrors restaurant Branch Manager / staff levels.
 * Inviteable staff roles: {@link #MANAGER}, {@link #COLLECTOR}, {@link #CARETAKER}, {@link #VIEWER}.
 * Owner roles stay with the property account holder.
 */
public enum PropertyAccessRole {
    /** Account owns the property — receives rent money, read-only dashboard. */
    OWNER,
    /** Account is both the owner and the manager (self-managed property). */
    OWNER_MANAGER,
    /** Day-to-day property ops (units, tenants, charges, staff). */
    MANAGER,
    /** Collect rent / record cash & MoMo payments. */
    COLLECTOR,
    /** Maintenance, viewings, unit upkeep. */
    CARETAKER,
    /** Read-only portfolio visibility. */
    VIEWER
}
