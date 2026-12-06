package com.scanny.model.enums;

/**
 * Section-level permissions for the property dashboard — same idea as
 * {@link AdminPermission}: each constant maps 1-to-1 to a sidebar item.
 * Invited staff get an explicit set chosen at invite time (not a fixed role pack).
 */
public enum RentPermission {

    VIEW_OVERVIEW("Overview"),
    VIEW_PROPERTIES("Properties"),
    VIEW_TENANTS("Tenants"),
    VIEW_RENT("Rent"),
    VIEW_QUERIES("Queries"),
    VIEW_LEASES("Leases"),
    VIEW_REPORTS("Reports"),
    VIEW_ACCOUNTING("Accounting"),
    VIEW_STAFF("Staff & roles"),
    VIEW_COLLECTIONS("Collections"),
    VIEW_CONFIG("Config");

    private final String label;

    RentPermission(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
