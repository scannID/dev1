package com.scanny.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.scanny.entity.Business;
import com.scanny.entity.CatalogItem;
import com.scanny.entity.Order;
import com.scanny.entity.OrderLineItem;
import com.scanny.model.enums.ItemKind;
import com.scanny.model.enums.OrderStatus;
import com.scanny.model.enums.PaymentStatus;
import com.scanny.model.enums.RoomStatus;
import com.scanny.repository.CatalogItemRepository;
import com.scanny.repository.OrderRepository;
import com.scanny.security.MerchantAccessService;
import com.scanny.security.OperationsAccessService;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class HotelOpsServiceAutoReleaseTest {

    @Mock CatalogItemRepository catalogItemRepository;
    @Mock OrderRepository orderRepository;
    @Mock MerchantAccessService merchantAccessService;
    @Mock OperationsAccessService operationsAccessService;
    @Mock BusinessService businessService;

    HotelOpsService service;

    @BeforeEach
    void setUp() {
        service = new HotelOpsService(
                catalogItemRepository,
                orderRepository,
                merchantAccessService,
                operationsAccessService,
                businessService
        );
    }

    @Test
    void expiredStayWithoutRenewalBecomesVacant() {
        CatalogItem room = lodging("room-1", RoomStatus.OCCUPIED);
        when(catalogItemRepository.findNonVacantLodgingByBusinessId("biz-1"))
                .thenReturn(List.of(room));
        when(orderRepository.findActiveBookingLinesForItem(
                eq("room-1"), any(LocalDate.class), eq(OrderStatus.Cancelled), eq(PaymentStatus.Refunded)
        )).thenReturn(List.of());
        when(orderRepository.findUpcomingBookingLinesForItem(
                eq("room-1"), any(LocalDate.class), eq(OrderStatus.Cancelled), eq(PaymentStatus.Refunded)
        )).thenReturn(List.of());
        when(catalogItemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        int changed = service.markOverdueCheckouts("biz-1");

        assertEquals(1, changed);
        assertEquals(RoomStatus.VACANT, room.getRoomStatus());
        verify(businessService).evictMenuCache("biz-1");
    }

    @Test
    void expiredStayWithFutureBookingStaysBooked() {
        CatalogItem room = lodging("room-2", RoomStatus.OCCUPIED);
        OrderLineItem future = futureLine("room-2", LocalDate.now().plusDays(3), LocalDate.now().plusDays(5));

        when(catalogItemRepository.findNonVacantLodgingByBusinessId("biz-1"))
                .thenReturn(List.of(room));
        when(orderRepository.findActiveBookingLinesForItem(
                eq("room-2"), any(LocalDate.class), eq(OrderStatus.Cancelled), eq(PaymentStatus.Refunded)
        )).thenReturn(List.of());
        when(orderRepository.findUpcomingBookingLinesForItem(
                eq("room-2"), any(LocalDate.class), eq(OrderStatus.Cancelled), eq(PaymentStatus.Refunded)
        )).thenReturn(List.of(future));
        when(catalogItemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        int changed = service.markOverdueCheckouts("biz-1");

        assertEquals(1, changed);
        assertEquals(RoomStatus.BOOKED, room.getRoomStatus());
        ArgumentCaptor<CatalogItem> captor = ArgumentCaptor.forClass(CatalogItem.class);
        verify(catalogItemRepository).save(captor.capture());
        assertEquals(RoomStatus.BOOKED, captor.getValue().getRoomStatus());
    }

    @Test
    void activeStayIsLeftAlone() {
        CatalogItem room = lodging("room-3", RoomStatus.OCCUPIED);
        OrderLineItem active = futureLine("room-3", LocalDate.now().minusDays(1), LocalDate.now().plusDays(2));
        active.getOrder().setPaymentStatus(PaymentStatus.Paid);

        when(catalogItemRepository.findNonVacantLodgingByBusinessId("biz-1"))
                .thenReturn(List.of(room));
        when(orderRepository.findActiveBookingLinesForItem(
                eq("room-3"), any(LocalDate.class), eq(OrderStatus.Cancelled), eq(PaymentStatus.Refunded)
        )).thenReturn(List.of(active));

        int changed = service.markOverdueCheckouts("biz-1");

        assertEquals(0, changed);
        assertEquals(RoomStatus.OCCUPIED, room.getRoomStatus());
        verify(catalogItemRepository, never()).save(any());
        verify(businessService, never()).evictMenuCache(any());
    }

    private static CatalogItem lodging(String id, RoomStatus status) {
        Business business = new Business();
        business.setId("biz-1");
        CatalogItem item = new CatalogItem();
        item.setId(id);
        item.setBusiness(business);
        item.setItemKind(ItemKind.ROOM);
        item.setRoomStatus(status);
        item.setUnitsAvailable(1);
        return item;
    }

    private static OrderLineItem futureLine(String itemId, LocalDate checkIn, LocalDate checkOut) {
        Order order = new Order();
        order.setStatus(OrderStatus.Pending);
        order.setPaymentStatus(PaymentStatus.Paid);
        OrderLineItem line = new OrderLineItem();
        line.setOrder(order);
        line.setItemId(itemId);
        line.setCheckInDate(checkIn);
        line.setCheckOutDate(checkOut);
        line.setNights((int) java.time.temporal.ChronoUnit.DAYS.between(checkIn, checkOut));
        return line;
    }
}
