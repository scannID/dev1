package com.scanny.model.enums;

/**
 * Lifecycle of a rent charge for a billing period.
 *
 * <p>Manual overrides (manager dashboard) must follow {@link #canTransitionTo(RentChargeStatus)}.
 * {@code PAID}/{@code PARTIAL} from payments are set by {@code RentChargeService.recomputeStatus}
 * after a completed payment — never via manual mark-paid.
 */
public enum RentChargeStatus {
    UNPAID,
    PARTIAL,
    OVERDUE,
    PAID,
    WAIVED;

    /**
     * Whether a manager may manually move this charge to {@code next}.
     * Same-status is always allowed (idempotent no-op).
     * {@code PAID} is never a manual target — payment confirmation sets it.
     * {@code WAIVED} is terminal for manual overrides.
     */
    public boolean canTransitionTo(RentChargeStatus next) {
        if (next == null) {
            return false;
        }
        if (this == next) {
            return true;
        }
        return switch (this) {
            case UNPAID -> next == PARTIAL || next == WAIVED || next == OVERDUE;
            case PARTIAL -> next == WAIVED || next == OVERDUE;
            case OVERDUE -> next == PARTIAL || next == WAIVED;
            case PAID, WAIVED -> false;
        };
    }
}
