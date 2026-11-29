package com.scanny.security;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.scanny.entity.Business;
import com.scanny.entity.BusinessStaff;
import com.scanny.exception.ApiException;
import com.scanny.model.enums.StaffRole;
import com.scanny.service.StaffService;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

class OperationsAccessServiceTest {

    private MerchantAccessService merchantAccessService;
    private StaffService staffService;
    private OperationsAccessService accessService;

    @BeforeEach
    void setUp() {
        merchantAccessService = mock(MerchantAccessService.class);
        staffService = mock(StaffService.class);
        accessService = new OperationsAccessService(merchantAccessService, staffService);
        when(merchantAccessService.currentJwt()).thenReturn(Optional.empty());
        when(merchantAccessService.isMerchant()).thenReturn(false);
    }

    @AfterEach
    void tearDown() {
        StaffSessionHolder.clear();
    }

    @Test
    void kitchenStaffCanAccessKitchenRoles() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.KITCHEN));

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.kitchenRoles())
        ).doesNotThrowAnyException();
    }

    @Test
    void kitchenStaffCannotAccessManagerRoles() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.KITCHEN));

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.managerRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("staff role cannot access");
    }

    @Test
    void cashierCannotAccessKitchenRoles() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.CASHIER));

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.kitchenRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("staff role cannot access");
    }

    @Test
    void managerCanAccessKitchenAndManagerRoles() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.MANAGER));

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.kitchenRoles())
        ).doesNotThrowAnyException();

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.managerRoles())
        ).doesNotThrowAnyException();
    }

    @Test
    void staffOnWrongBusinessIsForbidden() {
        StaffSessionHolder.set(staff("biz-other", StaffRole.MANAGER));

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.managerRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("do not have access");
    }

    @Test
    void missingAuthRequiresAuthentication() {
        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.kitchenRoles())
        )
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(401);
    }

    @Test
    void merchantJwtOwnerBypassesStaffRoleChecks() {
        when(merchantAccessService.currentJwt()).thenReturn(Optional.of(mock(Jwt.class)));
        when(merchantAccessService.isMerchant()).thenReturn(true);

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.managerRoles())
        ).doesNotThrowAnyException();
    }

    @Test
    void cashierCanAccessFloorAndHotelButNotKitchen() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.CASHIER));

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.floorRoles())
        ).doesNotThrowAnyException();

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.hotelRoles())
        ).doesNotThrowAnyException();

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.kitchenRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("staff role cannot access");
    }

    @Test
    void kitchenStaffCannotAccessHotelOrFloorSplits() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.KITCHEN));

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.hotelRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("staff role cannot access");

        assertThatThrownBy(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.floorRoles())
        )
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("staff role cannot access");
    }

    @Test
    void kitchenStaffCanAccessStockGlance() {
        StaffSessionHolder.set(staff("biz-1", StaffRole.KITCHEN));

        assertThatCode(() ->
                accessService.requireMerchantOrStaff("biz-1", null, OperationsAccessService.stockRoles())
        ).doesNotThrowAnyException();
    }

    private static BusinessStaff staff(String businessId, StaffRole role) {
        Business business = new Business();
        business.setId(businessId);
        BusinessStaff staff = new BusinessStaff();
        staff.setBusiness(business);
        staff.setRole(role);
        staff.setActive(true);
        return staff;
    }
}
