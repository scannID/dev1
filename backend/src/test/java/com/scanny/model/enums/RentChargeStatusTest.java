package com.scanny.model.enums;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RentChargeStatusTest {

    @Test
    void unpaidCanMoveForward() {
        assertThat(RentChargeStatus.UNPAID.canTransitionTo(RentChargeStatus.PARTIAL)).isTrue();
        assertThat(RentChargeStatus.UNPAID.canTransitionTo(RentChargeStatus.PAID)).isFalse();
        assertThat(RentChargeStatus.UNPAID.canTransitionTo(RentChargeStatus.WAIVED)).isTrue();
        assertThat(RentChargeStatus.UNPAID.canTransitionTo(RentChargeStatus.OVERDUE)).isTrue();
    }

    @Test
    void paidAndWaivedAreTerminal() {
        assertThat(RentChargeStatus.PAID.canTransitionTo(RentChargeStatus.UNPAID)).isFalse();
        assertThat(RentChargeStatus.PAID.canTransitionTo(RentChargeStatus.PARTIAL)).isFalse();
        assertThat(RentChargeStatus.WAIVED.canTransitionTo(RentChargeStatus.PAID)).isFalse();
        assertThat(RentChargeStatus.WAIVED.canTransitionTo(RentChargeStatus.UNPAID)).isFalse();
    }

    @Test
    void sameStatusIsAllowed() {
        assertThat(RentChargeStatus.PAID.canTransitionTo(RentChargeStatus.PAID)).isTrue();
        assertThat(RentChargeStatus.WAIVED.canTransitionTo(RentChargeStatus.WAIVED)).isTrue();
    }
}
