package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class RentTenantScreeningServiceTest {

    @Test
    void normalizeNinStripsSpacesHyphensAndCase() {
        assertEquals("CM123456789012", RentTenantScreeningService.normalizeNin(" cm-1234 5678 9012 "));
        assertEquals("CF99AA11", RentTenantScreeningService.normalizeNin("cf99-aa11"));
        assertEquals("", RentTenantScreeningService.normalizeNin("  "));
        assertEquals("", RentTenantScreeningService.normalizeNin(null));
    }
}
